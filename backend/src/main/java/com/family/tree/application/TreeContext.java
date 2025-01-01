package com.family.tree.application;

/** Contexte requête : arbre actif et propriétaire (JWT {@code sub}). */
public final class TreeContext {

    private static final ThreadLocal<String> TREE_ID = new ThreadLocal<>();
    private static final ThreadLocal<String> OWNER = new ThreadLocal<>();

    private TreeContext() {}

    public static void set(String treeId, String owner) {
        TREE_ID.set(treeId);
        OWNER.set(owner);
    }

    public static void clear() {
        TREE_ID.remove();
        OWNER.remove();
    }

    public static String treeId() {
        return TREE_ID.get();
    }

    public static String owner() {
        return OWNER.get();
    }

    public static String requireTreeId() {
        String id = TREE_ID.get();
        if (id == null || id.isBlank()) {
            throw new IllegalStateException("Aucun arbre actif dans le contexte de requête");
        }
        return id;
    }

    public static String requireOwner() {
        String owner = OWNER.get();
        if (owner == null || owner.isBlank()) {
            throw new IllegalStateException("Aucun propriétaire dans le contexte de requête");
        }
        return owner;
    }
}
