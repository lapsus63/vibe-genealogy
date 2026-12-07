package com.family.tree.application;

import com.family.tree.domain.model.*;
import com.family.tree.domain.port.in.*;
import com.family.tree.domain.port.out.TreeRepository;
import com.family.tree.domain.service.TreeExpander;
import com.family.tree.domain.support.SemanticIds;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Orchestration des cas d'usage : délègue au domaine et notifie le repository
 * après chaque mutation pour déclencher persistance + WAL (arbre du {@link TreeContext}).
 */
@Service
public class GenealogyService implements TreeQuery, PersonEditing, RelationEditing {

    private final TreeRepository repository;
    private final TreeExpander expander = new TreeExpander();

    public GenealogyService(TreeRepository repository) {
        this.repository = repository;
    }

    private Genealogy g() {
        return repository.load(TreeContext.requireTreeId());
    }

    private void touch(Genealogy genealogy) {
        repository.save(TreeContext.requireTreeId(), genealogy);
    }

    @Override
    public Genealogy fullTree() {
        return g();
    }

    @Override
    public TreeExpander.Subgraph expand(String rootId, int ascendants, int descendants, String mode) {
        int asc = ascendants;
        int desc = descendants;
        if (mode != null) {
            switch (mode.toUpperCase()) {
                case "PEDIGREE" -> desc = 0;
                case "DESCENDANTS" -> asc = 0;
                default -> { /* MIXED */ }
            }
        }
        return expander.expand(g(), rootId, asc, desc);
    }

    @Override
    public Person create(String firstName, String lastName, Sex sex) {
        Genealogy genealogy = g();
        Set<String> existing = genealogy.allPersons().stream().map(Person::id).collect(Collectors.toCollection(HashSet::new));
        String id = SemanticIds.forPerson(firstName, lastName, null, existing);
        Person p = new Person(id, firstName, lastName, sex);
        genealogy.addPerson(p);
        touch(genealogy);
        return p;
    }

    @Override
    public Person update(String id, String firstName, String lastName, Sex sex, String biography, String occupation, String birth, String birthPlace, String death, String deathPlace) {
        Genealogy genealogy = g();
        Person p = genealogy.person(id);
        if (p == null) throw new IllegalArgumentException("Personne introuvable : " + id);
        if (firstName != null) p.setFirstName(firstName);
        if (lastName != null) p.setLastName(lastName);
        if (sex != null) p.setSex(sex);
        if (biography != null) p.setBiography(biography);
        if (occupation != null) p.setOccupation(occupation);

        updateOrAddEvent(p, EventType.BIRTH, birth, birthPlace);
        updateOrAddEvent(p, EventType.DEATH, death, deathPlace);

        touch(genealogy);
        return p;
    }

    private void updateOrAddEvent(Person p, EventType type, String dateStr, String placeStr) {
        if (dateStr == null && placeStr == null) return;
        PersonEvent existing = p.events().stream().filter(e -> e.type() == type).findFirst().orElse(null);
        ApproximateDate date = ApproximateDate.of(dateStr);
        if (existing != null) {
            p.events().remove(existing);
            if ((dateStr != null && !dateStr.isBlank()) || (placeStr != null && !placeStr.isBlank())) {
                p.events().add(new PersonEvent(existing.id(), type, date, placeStr != null ? placeStr : existing.place(), existing.description()));
            }
        } else if ((dateStr != null && !dateStr.isBlank()) || (placeStr != null && !placeStr.isBlank())) {
            p.events().add(new PersonEvent(java.util.UUID.randomUUID().toString(), type, date, placeStr, null));
        }
    }

    @Override
    public void delete(String id) {
        Genealogy genealogy = g();
        genealogy.removePerson(id);
        touch(genealogy);
    }

    @Override
    public String createUnion(String a, String b) {
        Genealogy genealogy = g();
        Set<String> existing = genealogy.allUnions().stream().map(Union::id).collect(Collectors.toCollection(HashSet::new));
        String id = SemanticIds.forUnion(a, b, existing);
        Union u = new Union(id, a, b);
        genealogy.addUnion(u);
        touch(genealogy);
        return u.id();
    }

    @Override
    public void deleteUnion(String unionId) {
        Genealogy genealogy = g();
        genealogy.removeUnion(unionId);
        touch(genealogy);
    }

    @Override
    public void addChild(String unionId, String childId) {
        Genealogy genealogy = g();
        Union u = genealogy.union(unionId);
        if (u == null) throw new IllegalArgumentException("Union introuvable : " + unionId);
        if (!u.children().contains(childId)) u.children().add(childId);
        touch(genealogy);
    }

    @Override
    public void removeChild(String unionId, String childId) {
        Genealogy genealogy = g();
        Union u = genealogy.union(unionId);
        if (u != null) u.children().remove(childId);
        touch(genealogy);
    }
}
