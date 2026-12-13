package com.family.tree.adapter.out.persistence;

import com.family.tree.domain.model.*;
import com.family.tree.domain.support.SemanticIds;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/** Remap d'IDs GEDCOM ({@code I1}, {@code F1}) vers des IDs sémantiques. */
public final class SemanticIdRemapper {

    private SemanticIdRemapper() {}

    public record Result(Genealogy genealogy, Map<String, String> remap) {}

    public static Result remap(Genealogy source) {
        Map<String, String> remap = new LinkedHashMap<>();
        Set<String> usedPersons = new HashSet<>();
        Set<String> usedUnions = new HashSet<>();

        for (Person p : source.allPersons()) {
            String oldId = p.id();
            if (looksSemantic(oldId)) {
                remap.put(oldId, oldId);
                usedPersons.add(oldId);
            } else {
                String neu = SemanticIds.forPerson(p, usedPersons);
                usedPersons.add(neu);
                remap.put(oldId, neu);
            }
        }

        for (Union u : source.allUnions()) {
            String oldId = u.id();
            if (looksSemantic(oldId)) {
                remap.put(oldId, oldId);
                usedUnions.add(oldId);
            } else {
                String a = remap.getOrDefault(u.spouseA(), u.spouseA());
                String b = remap.getOrDefault(u.spouseB(), u.spouseB());
                String neu = SemanticIds.forUnion(a, b, usedUnions);
                usedUnions.add(neu);
                remap.put(oldId, neu);
            }
        }

        Genealogy target = new Genealogy();
        for (Person p : source.allPersons()) {
            String neu = remap.get(p.id());
            Person np = new Person(
                neu, p.firstName(), p.otherFirstNames(), p.lastName(), p.sex(),
                p.biography(), p.occupation(), null, null, null
            );
            for (PersonEvent e : p.events()) {
                String eid = e.id() != null && e.id().startsWith(p.id())
                    ? neu + e.id().substring(p.id().length())
                    : e.id();
                np.events().add(new PersonEvent(eid, e.type(), e.date(), e.place(), e.description(), e.geo(), e.geoFailureReason()));
            }
            np.media().addAll(p.media());
            target.addPerson(np);
        }
        for (Union u : source.allUnions()) {
            String neu = remap.get(u.id());
            String a = u.spouseA() == null ? null : remap.getOrDefault(u.spouseA(), u.spouseA());
            String b = u.spouseB() == null ? null : remap.getOrDefault(u.spouseB(), u.spouseB());
            Union nu = new Union(neu, a, b);
            for (String child : u.children()) {
                nu.children().add(remap.getOrDefault(child, child));
            }
            for (PersonEvent e : u.events()) {
                String eid = e.id() != null && e.id().startsWith(u.id())
                    ? neu + e.id().substring(u.id().length())
                    : e.id();
                nu.events().add(new PersonEvent(eid, e.type(), e.date(), e.place(), e.description(), e.geo(), e.geoFailureReason()));
            }
            target.addUnion(nu);
        }
        return new Result(target, Map.copyOf(remap));
    }

    /** Heuristique : un id sémantique contient un tiret et n'est pas du style GEDCOM I/F + digits. */
    static boolean looksSemantic(String id) {
        if (id == null || id.isBlank()) return false;
        if (id.matches("^[IF]\\d+$")) return false;
        return id.contains("-") || id.matches("^[a-z].*");
    }
}
