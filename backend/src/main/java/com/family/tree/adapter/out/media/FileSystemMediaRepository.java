package com.family.tree.adapter.out.media;

import com.family.tree.application.TreeContext;
import com.family.tree.domain.model.MediaAsset;
import com.family.tree.domain.port.out.MediaRepository;
import com.family.tree.domain.port.out.TreeRepository;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.nio.file.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

/** Stockage des médias sous {@code data/trees/{owner}/{slug}/media/{personId}/}. */
@Component
public class FileSystemMediaRepository implements MediaRepository {

    private static final String PROFILE_PHOTO_FILE = ".profile-photo";

    private final TreeRepository trees;

    public FileSystemMediaRepository(TreeRepository trees) {
        this.trees = trees;
    }

    private Path mediaRoot() {
        return trees.mediaDir(TreeContext.requireTreeId());
    }

    @Override
    public List<MediaAsset> list(String personId) throws Exception {
        Path dir = mediaRoot().resolve(safe(personId));
        if (!Files.isDirectory(dir)) return List.of();
        List<MediaAsset> out = new ArrayList<>();
        try (Stream<Path> stream = Files.list(dir)) {
            stream.filter(Files::isRegularFile)
                .filter(p -> !p.getFileName().toString().equals(PROFILE_PHOTO_FILE))
                .sorted().forEach(p -> {
                    String filename = p.getFileName().toString();
                    int dot = filename.lastIndexOf('.');
                    String id = dot > 0 ? filename.substring(0, dot) : filename;
                    String ext = dot > 0 ? filename.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
                    out.add(new MediaAsset(
                        id,
                        "/api/media/" + personId + "/" + filename,
                        null,
                        null,
                        kindFromExt(ext)
                    ));
                });
        }
        Path profilePhotoFile = profilePhotoFile(dir);
        if (Files.exists(profilePhotoFile)) {
            String profilePhotoId = Files.readString(profilePhotoFile).trim();
            if (!profilePhotoId.isEmpty()) {
                out.sort(Comparator.comparing(asset -> !asset.id().equals(profilePhotoId)));
            }
        }
        return out;
    }

    @Override
    public MediaAsset store(String personId, String originalFilename, MediaAsset.Kind kind, InputStream content)
        throws Exception {
        Path dir = mediaRoot().resolve(safe(personId));
        Files.createDirectories(dir);
        String ext = extensionOf(originalFilename);
        String id = UUID.randomUUID().toString().substring(0, 8);
        String filename = id + (ext.isEmpty() ? "" : "." + ext);
        Path target = dir.resolve(filename);
        Files.copy(content, target, StandardCopyOption.REPLACE_EXISTING);
        return new MediaAsset(
            id,
            "/api/media/" + personId + "/" + filename,
            originalFilename,
            Instant.now().toString(),
            kind
        );
    }

    @Override
    public void setProfilePhoto(String personId, String mediaId) throws Exception {
        MediaAsset photo = list(personId).stream()
            .filter(asset -> asset.id().equals(mediaId) && asset.kind() == MediaAsset.Kind.photo)
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException("La photo sélectionnée est introuvable"));
        Path dir = mediaRoot().resolve(safe(personId));
        Files.writeString(profilePhotoFile(dir), photo.id());
    }

    @Override
    public void delete(String personId, String mediaId) throws Exception {
        Path dir = mediaRoot().resolve(safe(personId));
        if (!Files.isDirectory(dir)) return;
        Path profilePhotoFile = profilePhotoFile(dir);
        if (Files.exists(profilePhotoFile) && Files.readString(profilePhotoFile).trim().equals(mediaId)) {
            Files.deleteIfExists(profilePhotoFile);
        }
        try (Stream<Path> stream = Files.list(dir)) {
            stream.filter(p -> {
                String name = p.getFileName().toString();
                return name.equals(mediaId) || name.startsWith(mediaId + ".");
            }).forEach(p -> {
                try {
                    Files.deleteIfExists(p);
                } catch (Exception ignored) {
                    /* best effort */
                }
            });
        }
    }

    @Override
    public InputStream open(String personId, String mediaId) throws Exception {
        String currentTreeId = TreeContext.treeId();
        if (currentTreeId != null) {
            try {
                Path dir = trees.mediaDir(currentTreeId).resolve(safe(personId));
                InputStream stream = tryOpenFromDir(dir, mediaId);
                if (stream != null) return stream;
            } catch (Exception ignored) {}
        }
        try {
            Path treesRoot = trees.treesRoot();
            if (Files.isDirectory(treesRoot)) {
                try (Stream<Path> owners = Files.list(treesRoot)) {
                    for (Path ownerDir : owners.filter(Files::isDirectory).toList()) {
                        try (Stream<Path> slugs = Files.list(ownerDir)) {
                            for (Path slugDir : slugs.filter(Files::isDirectory).toList()) {
                                Path dir = slugDir.resolve("media").resolve(safe(personId));
                                InputStream stream = tryOpenFromDir(dir, mediaId);
                                if (stream != null) return stream;
                            }
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        throw new NoSuchFileException(mediaId);
    }

    private static InputStream tryOpenFromDir(Path dir, String mediaId) {
        if (!Files.isDirectory(dir)) return null;
        try (Stream<Path> stream = Files.list(dir)) {
            Optional<Path> match = stream
                .filter(p -> {
                    String name = p.getFileName().toString();
                    return name.equals(mediaId) || name.startsWith(mediaId + ".");
                })
                .findFirst();
            if (match.isPresent()) {
                try {
                    return Files.newInputStream(match.get());
                } catch (Exception ignored) {}
            }
        } catch (Exception ignored) {}
        return null;
    }

    private static String safe(String personId) {
        return personId.replaceAll("[^A-Za-z0-9_-]", "_");
    }

    private static Path profilePhotoFile(Path dir) {
        return dir.resolve(PROFILE_PHOTO_FILE);
    }

    private static String extensionOf(String name) {
        if (name == null) return "";
        int dot = name.lastIndexOf('.');
        if (dot < 0 || dot == name.length() - 1) return "";
        return name.substring(dot + 1).replaceAll("[^A-Za-z0-9]", "").toLowerCase(Locale.ROOT);
    }

    private static MediaAsset.Kind kindFromExt(String ext) {
        return switch (ext) {
            case "jpg", "jpeg", "png", "gif", "webp", "bmp" -> MediaAsset.Kind.photo;
            case "mp3", "wav", "ogg", "m4a", "flac" -> MediaAsset.Kind.audio;
            case "mp4", "webm", "mov", "avi", "mkv" -> MediaAsset.Kind.video;
            default -> MediaAsset.Kind.document;
        };
    }
}
