package com.family.tree.domain.port.out;

import com.family.tree.domain.model.Genealogy;
import com.family.tree.domain.model.TreeInfo;

import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

/**
 * Port de persistance multi-arbres.
 * Chaque arbre a un id {@code owner/slug}, un cache mémoire et un snapshot YAML.
 */
public interface TreeRepository {

    Genealogy load(String treeId);

    void save(String treeId, Genealogy genealogy);

    List<TreeInfo> listByOwner(String owner);

    Optional<TreeInfo> findMeta(String treeId);

    TreeInfo requireMeta(String treeId);

    /** Crée un arbre (répertoire + meta + tree.yml) à partir d'un agrégat initial. */
    TreeInfo create(String owner, String slug, String name, String defaultPersonId, Genealogy initial);

    /** Clone un arbre source vers un nouveau propriétaire/slug. */
    TreeInfo cloneTree(String sourceTreeId, String owner, String slug, String name);

    boolean exists(String treeId);

    Path mediaDir(String treeId);

    /** Dossier racine contenant tous les arbres ({@code data/trees/}). */
    Path treesRoot();

    /** Assure qu'un arbre démo système existe (bootstrap / migration legacy). */
    void ensureSystemDemo();

    /**
     * Recharge l'arbre depuis {@code tree.yml} / {@code meta.yml} sur disque.
     * Invalide le cache mémoire, ignore le WAL pending (le YAML disque devient la SoT).
     */
    Genealogy reload(String treeId);
}
