package com.family.tree.adapter.out.persistence;

import com.family.tree.adapter.out.gedcom.GedcomFileAdapter;
import com.family.tree.adapter.out.gedcom.YamlFileAdapter;
import com.family.tree.domain.model.Genealogy;
import com.family.tree.domain.model.TreeInfo;
import com.family.tree.domain.port.out.TreeRepository;
import com.family.tree.domain.support.SemanticIds;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import com.fasterxml.jackson.dataformat.yaml.YAMLGenerator;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Cache mémoire multi-arbres + persistance YAML.
 * <ul>
 *   <li>{@code save} marque dirty et append un dump JSON dans le WAL de l'arbre</li>
 *   <li>un scheduler écrit atomiquement {@code tree.yml} puis purge le WAL</li>
 * </ul>
 */
@Component
public class InMemoryTreeRepository implements TreeRepository {

    private static final Logger log = LoggerFactory.getLogger(InMemoryTreeRepository.class);
    private static final String SYSTEM_OWNER = "system";
    private static final String DEMO_SLUG = "demo";
    private static final String SYSTEM_DEMO_ID = TreeInfo.composeId(SYSTEM_OWNER, DEMO_SLUG);

    private final Path dataDir;
    private final Path treesRoot;
    private final YamlFileAdapter yaml;
    private final GedcomFileAdapter gedcom;
    private final ObjectMapper jsonMapper = new ObjectMapper();
    private final ObjectMapper yamlMetaMapper;

    private final Map<String, Genealogy> cache = new ConcurrentHashMap<>();
    private final Map<String, TreeInfo> metaCache = new ConcurrentHashMap<>();
    private final Set<String> dirty = ConcurrentHashMap.newKeySet();

    public InMemoryTreeRepository(@Value("${app.data-dir}") String dataDir, YamlFileAdapter yaml, GedcomFileAdapter gedcom) {
        this.dataDir = Path.of(dataDir).toAbsolutePath().normalize();
        this.treesRoot = this.dataDir.resolve("trees");
        this.yaml = yaml;
        this.gedcom = gedcom;
        YAMLFactory factory = new YAMLFactory().disable(YAMLGenerator.Feature.WRITE_DOC_START_MARKER);
        this.yamlMetaMapper = new ObjectMapper(factory);
    }

    @PostConstruct
    public void init() throws Exception {
        Files.createDirectories(treesRoot);
        ensureSystemDemo();
        log.info("Persistance YAML prête sous {}", treesRoot);
    }

    @Override
    public synchronized void ensureSystemDemo() {
        try {
            if (exists(SYSTEM_DEMO_ID)) {
                loadIntoCache(SYSTEM_DEMO_ID);
                return;
            }
            Path legacyGed = dataDir.resolve("tree.ged");
            if (Files.isRegularFile(legacyGed) && !hasAnyTree()) {
                migrateLegacyGedcom(legacyGed);
                return;
            }
            bootstrapDemoFromClasspath();
        } catch (Exception e) {
            throw new IllegalStateException("Impossible d'initialiser l'arbre démo système", e);
        }
    }

    private boolean hasAnyTree() throws Exception {
        if (!Files.isDirectory(treesRoot)) return false;
        try (DirectoryStream<Path> owners = Files.newDirectoryStream(treesRoot)) {
            for (Path ownerDir : owners) {
                if (!Files.isDirectory(ownerDir)) continue;
                try (DirectoryStream<Path> trees = Files.newDirectoryStream(ownerDir)) {
                    for (Path treeDir : trees) {
                        if (Files.isRegularFile(treeDir.resolve("tree.yml"))) return true;
                    }
                }
            }
        }
        return false;
    }

    private void bootstrapDemoFromClasspath() throws Exception {
        Genealogy g;
        try (InputStream in = new ClassPathResource("bootstrap/demo/tree.yml").getInputStream()) {
            g = yaml.loadFresh(in);
        }
        Instant now = Instant.now();
        TreeInfo meta = new TreeInfo(
            SYSTEM_DEMO_ID, DEMO_SLUG, "Famille Dupont (démo)", SYSTEM_OWNER,
            "luc-dupont-1972", now, now, Map.of()
        );
        writeTreeFiles(meta, g);
        cache.put(SYSTEM_DEMO_ID, g);
        metaCache.put(SYSTEM_DEMO_ID, meta);
        log.info("Bootstrap YAML système : {} personnes", g.allPersons().size());
    }

    private void migrateLegacyGedcom(Path legacyGed) throws Exception {
        log.warn("Migration legacy {} → trees/{}/{}", legacyGed, SYSTEM_OWNER, DEMO_SLUG);
        Genealogy raw;
        try (InputStream in = Files.newInputStream(legacyGed)) {
            raw = gedcom.loadFresh(in);
        }
        SemanticIdRemapper.Result remapped = SemanticIdRemapper.remap(raw);
        String defaultPerson = remapped.remap().getOrDefault("I5",
            remapped.genealogy().allPersons().stream().map(p -> p.id()).sorted().findFirst().orElse(null));
        Instant now = Instant.now();
        TreeInfo meta = new TreeInfo(
            SYSTEM_DEMO_ID, DEMO_SLUG, "Arbre migré", SYSTEM_OWNER,
            defaultPerson, now, now, remapped.remap()
        );
        writeTreeFiles(meta, remapped.genealogy());
        Path legacyMedia = dataDir.resolve("media");
        if (Files.isDirectory(legacyMedia)) {
            Path targetMedia = mediaDir(SYSTEM_DEMO_ID);
            Files.createDirectories(targetMedia);
            try (DirectoryStream<Path> stream = Files.newDirectoryStream(legacyMedia)) {
                for (Path personDir : stream) {
                    if (!Files.isDirectory(personDir)) continue;
                    String oldId = personDir.getFileName().toString();
                    String newId = remapped.remap().getOrDefault(oldId, oldId);
                    Path dest = targetMedia.resolve(safeSegment(newId));
                    copyDirectory(personDir, dest);
                }
            }
        }
        cache.put(SYSTEM_DEMO_ID, remapped.genealogy());
        metaCache.put(SYSTEM_DEMO_ID, meta);
        Path bak = dataDir.resolve("tree.ged.migrated");
        Files.move(legacyGed, bak, StandardCopyOption.REPLACE_EXISTING);
        log.info("Migration terminée → {}", bak.getFileName());
    }

    @Override
    public synchronized Genealogy load(String treeId) {
        Genealogy g = cache.get(treeId);
        if (g != null) return g;
        try {
            return loadIntoCache(treeId);
        } catch (Exception e) {
            throw new NoSuchElementException("Arbre introuvable : " + treeId);
        }
    }

    @Override
    public synchronized Genealogy reload(String treeId) {
        try {
            purgeWal(treeId);
            dirty.remove(treeId);
            cache.remove(treeId);
            metaCache.remove(treeId);
            Genealogy g = loadIntoCache(treeId);
            log.info("Arbre {} rechargé depuis le disque : {} personnes, {} unions",
                treeId, g.allPersons().size(), g.allUnions().size());
            return g;
        } catch (NoSuchElementException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Échec reload de " + treeId + " : " + e.getMessage(), e);
        }
    }

    private void purgeWal(String treeId) throws Exception {
        Path walDir = treeDir(treeId).resolve("wal");
        if (!Files.isDirectory(walDir)) return;
        try (DirectoryStream<Path> stream = Files.newDirectoryStream(walDir, "pending-*.json")) {
            for (Path p : stream) Files.deleteIfExists(p);
        }
    }

    private Genealogy loadIntoCache(String treeId) throws Exception {
        Path treeFile = treeDir(treeId).resolve("tree.yml");
        if (!Files.isRegularFile(treeFile)) {
            throw new NoSuchElementException("Arbre introuvable : " + treeId);
        }
        TreeInfo meta = readMeta(treeId);
        Genealogy g;
        try (InputStream in = Files.newInputStream(treeFile)) {
            g = yaml.loadFresh(in);
        }
        // Ancien bug clone : YAML écrit sans champ id → agrégat vide alors que le fichier n'est pas vide
        if (g.allPersons().isEmpty() && Files.size(treeFile) > 64 && !SYSTEM_DEMO_ID.equals(treeId)) {
            log.warn("Arbre {} chargé vide depuis un YAML suspect — tentative de réparation", treeId);
            cache.put(treeId, g);
            metaCache.put(treeId, meta);
            if (repairEmptyTreeIfNeeded(treeId)) {
                return cache.get(treeId);
            }
        }
        replayWalIfPresent(treeId, g);
        cache.put(treeId, g);
        metaCache.put(treeId, meta);
        log.info("Arbre {} chargé : {} personnes, {} unions",
            treeId, g.allPersons().size(), g.allUnions().size());
        return g;
    }

    @Override
    public synchronized void save(String treeId, Genealogy g) {
        cache.put(treeId, g);
        dirty.add(treeId);
        TreeInfo meta = metaCache.get(treeId);
        if (meta != null) {
            metaCache.put(treeId, meta.withUpdatedAt(Instant.now()));
        }
        try {
            Path walDir = treeDir(treeId).resolve("wal");
            Files.createDirectories(walDir);
            Path walFile = walDir.resolve("pending-" + Instant.now().toEpochMilli() + ".json");
            try (OutputStream out = Files.newOutputStream(walFile)) {
                jsonMapper.writeValue(out, g);
            }
            snapshotTree(treeId);
        } catch (Exception e) {
            throw new IllegalStateException("Échec écriture WAL / YAML pour " + treeId, e);
        }
    }

    @Scheduled(fixedDelayString = "${app.persistence.snapshot-interval-seconds:30}000")
    public synchronized void snapshotDirtyTrees() {
        for (String treeId : Set.copyOf(dirty)) {
            try {
                snapshotTree(treeId);
            } catch (Exception e) {
                log.error("Échec snapshot YAML pour {}", treeId, e);
            }
        }
    }

    private void snapshotTree(String treeId) throws Exception {
        Genealogy g = cache.get(treeId);
        if (g == null) {
            dirty.remove(treeId);
            return;
        }
        Path dir = treeDir(treeId);
        Files.createDirectories(dir);
        Path treeFile = dir.resolve("tree.yml");
        Path tmp = dir.resolve("tree.yml.tmp");
        try (OutputStream out = Files.newOutputStream(tmp)) {
            yaml.write(g, out);
        }
        atomicMove(tmp, treeFile);
        TreeInfo meta = metaCache.get(treeId);
        if (meta != null) {
            writeMeta(meta.withUpdatedAt(Instant.now()));
        }
        Path walDir = dir.resolve("wal");
        if (Files.isDirectory(walDir)) {
            try (DirectoryStream<Path> stream = Files.newDirectoryStream(walDir, "pending-*.json")) {
                for (Path p : stream) Files.deleteIfExists(p);
            }
        }
        dirty.remove(treeId);
        log.debug("Snapshot YAML écrit ({})", treeFile);
    }

    private void replayWalIfPresent(String treeId, Genealogy current) throws Exception {
        Path walDir = treeDir(treeId).resolve("wal");
        if (!Files.isDirectory(walDir)) return;
        Path latest = null;
        try (DirectoryStream<Path> stream = Files.newDirectoryStream(walDir, "pending-*.json")) {
            for (Path p : stream) {
                if (latest == null || Files.getLastModifiedTime(p).compareTo(Files.getLastModifiedTime(latest)) > 0) {
                    latest = p;
                }
            }
        }
        if (latest == null) return;
        log.warn("Rejeu WAL détecté pour {} : {}", treeId, latest.getFileName());
        Genealogy g = jsonMapper.readValue(latest.toFile(), Genealogy.class);
        cache.put(treeId, g);
        dirty.add(treeId);
        snapshotTree(treeId);
    }

    @Override
    public synchronized List<TreeInfo> listByOwner(String owner) {
        List<TreeInfo> out = new ArrayList<>();
        Path ownerDir = treesRoot.resolve(safeSegment(owner));
        if (!Files.isDirectory(ownerDir)) return out;
        try (DirectoryStream<Path> stream = Files.newDirectoryStream(ownerDir)) {
            for (Path treeDir : stream) {
                if (!Files.isDirectory(treeDir)) continue;
                if (!Files.isRegularFile(treeDir.resolve("meta.yml"))) continue;
                String treeId = TreeInfo.composeId(owner, treeDir.getFileName().toString());
                out.add(requireMeta(treeId));
            }
        } catch (Exception e) {
            throw new IllegalStateException("Impossible de lister les arbres de " + owner, e);
        }
        out.sort(Comparator.comparing(TreeInfo::slug));
        return out;
    }

    @Override
    public Optional<TreeInfo> findMeta(String treeId) {
        TreeInfo cached = metaCache.get(treeId);
        if (cached != null) return Optional.of(cached);
        try {
            if (!Files.isRegularFile(treeDir(treeId).resolve("meta.yml"))) return Optional.empty();
            TreeInfo meta = readMeta(treeId);
            metaCache.put(treeId, meta);
            return Optional.of(meta);
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    @Override
    public TreeInfo requireMeta(String treeId) {
        return findMeta(treeId).orElseThrow(() -> new NoSuchElementException("Arbre introuvable : " + treeId));
    }

    @Override
    public synchronized TreeInfo create(
        String owner, String slug, String name, String defaultPersonId, Genealogy initial
    ) {
        String safeSlug = SemanticIds.slug(slug);
        String treeId = TreeInfo.composeId(owner, safeSlug);
        if (exists(treeId)) {
            throw new IllegalArgumentException("Un arbre existe déjà : " + treeId);
        }
        Instant now = Instant.now();
        TreeInfo meta = new TreeInfo(treeId, safeSlug, name, owner, defaultPersonId, now, now, Map.of());
        try {
            writeTreeFiles(meta, initial == null ? new Genealogy() : initial);
        } catch (Exception e) {
            throw new IllegalStateException("Échec création arbre " + treeId, e);
        }
        cache.put(treeId, initial == null ? new Genealogy() : initial);
        metaCache.put(treeId, meta);
        return meta;
    }

    @Override
    public synchronized TreeInfo cloneTree(String sourceTreeId, String owner, String slug, String name) {
        Genealogy source = load(sourceTreeId);
        TreeInfo sourceMeta = requireMeta(sourceTreeId);
        Genealogy copy = deepCopy(source);
        TreeInfo created = create(owner, slug, name, sourceMeta.defaultPersonId(), copy);
        try {
            Path srcMedia = mediaDir(sourceTreeId);
            if (Files.isDirectory(srcMedia)) {
                copyDirectory(srcMedia, mediaDir(created.id()));
            }
        } catch (Exception e) {
            log.warn("Clone médias partiel pour {}", created.id(), e);
        }
        return created;
    }

    /**
     * Répare un arbre YAML corrompu (personnes sans {@code id} après un ancien clone Jackson).
     * Remplace le contenu par une copie de {@code system/demo} si l'agrégat est vide.
     */
    public synchronized boolean repairEmptyTreeIfNeeded(String treeId) {
        if (SYSTEM_DEMO_ID.equals(treeId)) return false;
        Genealogy g = cache.get(treeId);
        if (g == null) {
            try {
                g = loadIntoCache(treeId);
            } catch (Exception e) {
                return false;
            }
        }
        if (!g.allPersons().isEmpty()) return false;
        Path treeFile = treeDir(treeId).resolve("tree.yml");
        try {
            if (!Files.isRegularFile(treeFile) || Files.size(treeFile) < 32) return false;
            if (!exists(SYSTEM_DEMO_ID)) ensureSystemDemo();
            Genealogy source = load(SYSTEM_DEMO_ID);
            Genealogy copy = deepCopy(source);
            TreeInfo meta = requireMeta(treeId);
            String defaultPerson = requireMeta(SYSTEM_DEMO_ID).defaultPersonId();
            TreeInfo fixed = meta.withDefaultPersonId(defaultPerson).withUpdatedAt(Instant.now());
            writeTreeFiles(fixed, copy);
            cache.put(treeId, copy);
            metaCache.put(treeId, fixed);
            dirty.remove(treeId);
            log.warn("Arbre {} réparé depuis {} (YAML sans ids)", treeId, SYSTEM_DEMO_ID);
            return true;
        } catch (Exception e) {
            log.error("Échec réparation arbre {}", treeId, e);
            return false;
        }
    }

    @Override
    public boolean exists(String treeId) {
        return Files.isRegularFile(treeDir(treeId).resolve("tree.yml"));
    }

    @Override
    public Path mediaDir(String treeId) {
        return treeDir(treeId).resolve("media");
    }

    @Override
    public Path treesRoot() {
        return treesRoot;
    }

    Path treeDir(String treeId) {
        String[] parts = splitTreeId(treeId);
        return treesRoot.resolve(safeSegment(parts[0])).resolve(safeSegment(parts[1]));
    }

    private void writeTreeFiles(TreeInfo meta, Genealogy g) throws Exception {
        Path dir = treeDir(meta.id());
        Files.createDirectories(dir);
        Files.createDirectories(dir.resolve("media"));
        Files.createDirectories(dir.resolve("wal"));
        Path tmp = dir.resolve("tree.yml.tmp");
        try (OutputStream out = Files.newOutputStream(tmp)) {
            yaml.write(g, out);
        }
        atomicMove(tmp, dir.resolve("tree.yml"));
        writeMeta(meta);
    }

    private void writeMeta(TreeInfo meta) throws Exception {
        Path dir = treeDir(meta.id());
        Files.createDirectories(dir);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", meta.id());
        map.put("slug", meta.slug());
        map.put("name", meta.name());
        map.put("owner", meta.owner());
        map.put("defaultPersonId", meta.defaultPersonId());
        map.put("createdAt", meta.createdAt().toString());
        map.put("updatedAt", meta.updatedAt().toString());
        if (!meta.idRemap().isEmpty()) {
            map.put("idRemap", meta.idRemap());
        }
        Path tmp = dir.resolve("meta.yml.tmp");
        yamlMetaMapper.writeValue(tmp.toFile(), map);
        atomicMove(tmp, dir.resolve("meta.yml"));
        metaCache.put(meta.id(), meta);
    }

    @SuppressWarnings("unchecked")
    private TreeInfo readMeta(String treeId) throws Exception {
        Path metaFile = treeDir(treeId).resolve("meta.yml");
        Map<String, Object> map = yamlMetaMapper.readValue(metaFile.toFile(), Map.class);
        String owner = str(map.get("owner"));
        String slug = str(map.get("slug"));
        String id = str(map.get("id"));
        if (id == null || id.isBlank()) id = TreeInfo.composeId(owner, slug);
        Instant created = parseInstant(map.get("createdAt"));
        Instant updated = parseInstant(map.get("updatedAt"));
        Map<String, String> remap = Map.of();
        Object rawRemap = map.get("idRemap");
        if (rawRemap instanceof Map<?, ?> m) {
            Map<String, String> tmp = new LinkedHashMap<>();
            m.forEach((k, v) -> tmp.put(String.valueOf(k), String.valueOf(v)));
            remap = tmp;
        }
        return new TreeInfo(
            id, slug, str(map.get("name")), owner,
            str(map.get("defaultPersonId")), created, updated, remap
        );
    }

    private static Genealogy deepCopy(Genealogy source) {
        // Round-trip YAML (préserve les ids sémantiques ; le JSON Jackson omettait id() sans getId())
        try {
            YamlFileAdapter adapter = new YamlFileAdapter();
            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            adapter.write(source, baos);
            return adapter.loadFresh(new java.io.ByteArrayInputStream(baos.toByteArray()));
        } catch (Exception e) {
            throw new IllegalStateException("Échec copie arbre", e);
        }
    }

    private static String[] splitTreeId(String treeId) {
        if (treeId == null || treeId.isBlank()) throw new IllegalArgumentException("treeId vide");
        int slash = treeId.indexOf('/');
        if (slash <= 0 || slash == treeId.length() - 1) {
            throw new IllegalArgumentException("treeId invalide (attendu owner/slug) : " + treeId);
        }
        return new String[]{treeId.substring(0, slash), treeId.substring(slash + 1)};
    }

    static String safeSegment(String s) {
        return s.replaceAll("[^A-Za-z0-9._@-]", "_");
    }

    private static void atomicMove(Path from, Path to) throws Exception {
        try {
            Files.move(from, to, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(from, to, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private static void copyDirectory(Path src, Path dest) throws Exception {
        Files.walk(src).forEach(p -> {
            try {
                Path rel = src.relativize(p);
                Path target = dest.resolve(rel.toString());
                if (Files.isDirectory(p)) {
                    Files.createDirectories(target);
                } else {
                    Files.createDirectories(target.getParent());
                    Files.copy(p, target, StandardCopyOption.REPLACE_EXISTING);
                }
            } catch (Exception e) {
                throw new RuntimeException(e);
            }
        });
    }

    private static String str(Object o) {
        return o == null ? null : String.valueOf(o);
    }

    private static Instant parseInstant(Object o) {
        if (o == null) return Instant.now();
        try {
            return Instant.parse(String.valueOf(o));
        } catch (Exception e) {
            return Instant.now();
        }
    }
}
