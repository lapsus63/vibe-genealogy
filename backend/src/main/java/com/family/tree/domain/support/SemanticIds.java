package com.family.tree.domain.support;

import com.family.tree.domain.model.Person;
import com.family.tree.domain.model.PersonEvent;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/** Génération d'identifiants sémantiques lisibles ({@code jean-dupont-1920}). */
public final class SemanticIds {

    private SemanticIds() {}

    public static String forPerson(String firstName, String lastName, Integer birthYear, Set<String> existing) {
        String base = slug(firstName) + "-" + slug(lastName);
        base = base + "-" + Objects.requireNonNullElseGet(birthYear, SemanticIds::shortUuid);
        return uniquify(base, existing);
    }

    public static String forPerson(Person person, Set<String> existing) {
        Integer year = null;
        PersonEvent birth = person.birthEvent();
        if (birth != null && birth.date() != null) year = birth.date().year();
        return forPerson(person.firstName(), person.lastName(), year, existing);
    }

    public static String forUnion(String spouseA, String spouseB, Set<String> existing) {
        String a = spouseA == null || spouseA.isBlank() ? "inconnu" : firstToken(spouseA);
        String b = spouseB == null || spouseB.isBlank() ? "inconnu" : firstToken(spouseB);
        return uniquify(a + "-" + b, existing);
    }

    public static String slug(String raw) {
        if (raw == null || raw.isBlank()) return "x";
        String n = Normalizer.normalize(raw.trim(), Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "")
            .toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9]+", "-")
            .replaceAll("^-+|-+$", "");
        return n.isEmpty() ? "x" : n;
    }

    private static String firstToken(String id) {
        int dash = id.indexOf('-');
        return dash > 0 ? id.substring(0, dash) : id;
    }

    private static String uniquify(String base, Set<String> existing) {
        if (!existing.contains(base)) return base;
        int i = 2;
        while (existing.contains(base + "-" + i)) i++;
        return base + "-" + i;
    }

    private static String shortUuid() {
        return UUID.randomUUID().toString().substring(0, 6);
    }
}
