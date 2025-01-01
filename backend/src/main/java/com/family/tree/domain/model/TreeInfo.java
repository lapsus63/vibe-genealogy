package com.family.tree.domain.model;

import java.time.Instant;
import java.util.Map;

/** Métadonnées d'un arbre généalogique multi-tenant. */
public record TreeInfo(
    String id,
    String slug,
    String name,
    String owner,
    String defaultPersonId,
    Instant createdAt,
    Instant updatedAt,
    Map<String, String> idRemap
) {
    public TreeInfo {
        if (idRemap == null) idRemap = Map.of();
        else idRemap = Map.copyOf(idRemap);
    }

    public static String composeId(String owner, String slug) {
        return owner + "/" + slug;
    }

    public TreeInfo withUpdatedAt(Instant at) {
        return new TreeInfo(id, slug, name, owner, defaultPersonId, createdAt, at, idRemap);
    }

    public TreeInfo withDefaultPersonId(String personId) {
        return new TreeInfo(id, slug, name, owner, personId, createdAt, updatedAt, idRemap);
    }

}
