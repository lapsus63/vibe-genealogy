package com.family.tree.adapter.in.rest;

import com.family.tree.application.TreeAccessService;
import com.family.tree.application.TreeContext;
import com.family.tree.domain.model.TreeInfo;
import com.family.tree.domain.port.out.TreeRepository;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trees")
public class TreesController {

    private final TreeAccessService treeAccess;
    private final TreeRepository trees;

    public TreesController(TreeAccessService treeAccess, TreeRepository trees) {
        this.treeAccess = treeAccess;
        this.trees = trees;
    }

    @GetMapping
    public List<TreeDto> list() {
        String owner = TreeContext.requireOwner();
        return treeAccess.listForOwner(owner).stream().map(TreeDto::from).toList();
    }

    @PostMapping
    public TreeDto create(@RequestBody CreateTreeRequest req) {
        String owner = TreeContext.requireOwner();
        TreeInfo created = treeAccess.createForOwner(owner, req.slug(), req.name());
        return TreeDto.from(created);
    }

    /**
     * Recharge l'arbre actif depuis {@code tree.yml} sur disque (après édition manuelle).
     * Header optionnel {@code X-Tree-Id} ; sinon arbre par défaut de l'utilisateur.
     */
    @PostMapping("/reload")
    public Map<String, Object> reload() {
        String owner = TreeContext.requireOwner();
        String treeId = TreeContext.requireTreeId();
        treeAccess.assertOwns(owner, treeId);
        var g = trees.reload(treeId);
        return Map.of(
            "treeId", treeId,
            "persons", g.allPersons().size(),
            "unions", g.allUnions().size()
        );
    }

    public record CreateTreeRequest(String slug, String name) {}

    public record TreeDto(
        String id,
        String slug,
        String name,
        String owner,
        String defaultPersonId,
        Instant createdAt,
        Instant updatedAt
    ) {
        static TreeDto from(TreeInfo t) {
            return new TreeDto(
                t.id(), t.slug(), t.name(), t.owner(),
                t.defaultPersonId(), t.createdAt(), t.updatedAt()
            );
        }
    }
}
