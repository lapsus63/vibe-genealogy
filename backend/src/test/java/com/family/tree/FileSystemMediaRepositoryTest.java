package com.family.tree;

import com.family.tree.adapter.out.media.FileSystemMediaRepository;
import com.family.tree.application.TreeContext;
import com.family.tree.domain.port.out.TreeRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.InputStream;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class FileSystemMediaRepositoryTest {

    @TempDir
    Path tempDir;

    @AfterEach
    void clearContext() {
        TreeContext.clear();
    }

    private TreeRepository stubTreeRepo(Path treesRoot) {
        return (TreeRepository) Proxy.newProxyInstance(
            TreeRepository.class.getClassLoader(),
            new Class<?>[]{TreeRepository.class},
            (proxy, method, args) -> {
                if ("treesRoot".equals(method.getName())) {
                    return treesRoot;
                }
                if ("mediaDir".equals(method.getName())) {
                    String treeId = (String) args[0];
                    String[] parts = treeId.split("/", 2);
                    return treesRoot.resolve(parts[0]).resolve(parts[1]).resolve("media");
                }
                throw new UnsupportedOperationException(method.getName());
            }
        );
    }

    @Test
    void openFindsMediaInOtherOwnerTreeWhenContextIsSystemDemo() throws Exception {
        Path treesRoot = tempDir.resolve("trees");
        Path targetDir = treesRoot.resolve("c6121a90-420b-46da-9424-6fe26719e0e1").resolve("default")
            .resolve("media").resolve("sylvie-culture-1948");
        Files.createDirectories(targetDir);
        byte[] expected = "fake-jpeg-bytes".getBytes(StandardCharsets.UTF_8);
        Files.write(targetDir.resolve("18bd19ae.jpg"), expected);

        Files.createDirectories(treesRoot.resolve("system").resolve("demo").resolve("media"));

        FileSystemMediaRepository repo = new FileSystemMediaRepository(stubTreeRepo(treesRoot));
        TreeContext.set("system/demo", "system");

        try (InputStream in = repo.open("sylvie-culture-1948", "18bd19ae")) {
            assertArrayEquals(expected, in.readAllBytes());
        }
    }

    @Test
    void openThrowsNoSuchFileWhenMissingEverywhere() throws Exception {
        Path treesRoot = tempDir.resolve("trees");
        Files.createDirectories(treesRoot.resolve("system").resolve("demo").resolve("media"));

        FileSystemMediaRepository repo = new FileSystemMediaRepository(stubTreeRepo(treesRoot));
        TreeContext.set("system/demo", "system");

        assertThrows(NoSuchFileException.class, () -> repo.open("sylvie-culture-1948", "missing"));
    }
}
