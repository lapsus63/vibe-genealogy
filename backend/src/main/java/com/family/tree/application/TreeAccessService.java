package com.family.tree.application;

import com.family.tree.domain.model.TreeInfo;
import com.family.tree.domain.port.out.TreeRepository;
import com.family.tree.domain.support.SemanticIds;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Résolution d'arbre pour l'utilisateur courant (ownership + provisioning). */
@Service
public class TreeAccessService {

    public static final String DEFAULT_SLUG = "default";
    private static final String SYSTEM_DEMO = "system/demo";

    private final TreeRepository repository;

    public TreeAccessService(TreeRepository repository) {
        this.repository = repository;
    }

    public List<TreeInfo> listForOwner(String owner) {
        ensureDefaultTree(owner);
        return repository.listByOwner(owner);
    }

    public TreeInfo createForOwner(String owner, String slug, String name) {
        String safeSlug = SemanticIds.slug(slug == null || slug.isBlank() ? DEFAULT_SLUG : slug);
        String displayName = (name == null || name.isBlank()) ? safeSlug : name;
        if (repository.exists(TreeInfo.composeId(owner, safeSlug))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Arbre déjà existant : " + safeSlug);
        }
        repository.ensureSystemDemo();
        if (repository.exists(SYSTEM_DEMO)) {
            return repository.cloneTree(SYSTEM_DEMO, owner, safeSlug, displayName);
        }
        return repository.create(owner, safeSlug, displayName, null, null);
    }

    /** Résout l'arbre actif : header {@code X-Tree-Id} ou arbre par défaut du propriétaire. */
    public TreeInfo resolveActiveTree(String owner, String requestedTreeId) {
        ensureDefaultTree(owner);
        if (requestedTreeId != null && !requestedTreeId.isBlank()) {
            TreeInfo meta = repository.findMeta(requestedTreeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Arbre introuvable"));
            if (!owner.equals(meta.owner())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé à cet arbre");
            }
            return meta;
        }
        List<TreeInfo> trees = repository.listByOwner(owner);
        return trees.stream()
            .filter(t -> DEFAULT_SLUG.equals(t.slug()))
            .findFirst()
            .orElse(trees.getFirst());
    }

    public void assertOwns(String owner, String treeId) {
        TreeInfo meta = repository.requireMeta(treeId);
        if (!owner.equals(meta.owner())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé à cet arbre");
        }
    }

    private void ensureDefaultTree(String owner) {
        if (owner == null || owner.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Utilisateur non authentifié");
        }
        if (!repository.listByOwner(owner).isEmpty()) return;
        repository.ensureSystemDemo();
        if (repository.exists(SYSTEM_DEMO)) {
            repository.cloneTree(SYSTEM_DEMO, owner, DEFAULT_SLUG, "Mon arbre");
        } else {
            repository.create(owner, DEFAULT_SLUG, "Mon arbre", null, null);
        }
    }
}
