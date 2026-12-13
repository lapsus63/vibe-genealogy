package com.family.tree.application;

import com.family.tree.domain.model.*;
import com.family.tree.domain.port.in.*;
import com.family.tree.domain.port.out.TreeRepository;
import com.family.tree.domain.service.TreeExpander;
import com.family.tree.domain.support.SemanticIds;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Orchestration des cas d'usage : délègue au domaine et notifie le repository
 * après chaque mutation pour déclencher persistance + WAL (arbre du {@link TreeContext}).
 */
@Service
public class GenealogyService implements TreeQuery, PersonEditing, RelationEditing, SourceEditing {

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
    public Person createWithRelation(String firstName, String lastName, Sex sex, String relationType, String relatedPersonId) {
        Genealogy genealogy = g();
        boolean hasExistingPersons = !genealogy.allPersons().isEmpty();
        String normalizedType = relationType == null ? "" : relationType.trim().toLowerCase(Locale.ROOT);
        String relatedId = relatedPersonId == null ? "" : relatedPersonId.trim();
        Person relatedPerson = null;

        if (hasExistingPersons) {
            if (normalizedType.isBlank() || relatedId.isBlank()) {
                throw new IllegalArgumentException("Une relation avec une personne existante est obligatoire");
            }
            if (!Set.of("parent", "child", "spouse").contains(normalizedType)) {
                throw new IllegalArgumentException("Type de relation invalide : " + relationType);
            }
            relatedPerson = genealogy.person(relatedId);
            if (relatedPerson == null) throw new IllegalArgumentException("Personne liée introuvable : " + relatedId);
        } else if (!normalizedType.isBlank() || !relatedId.isBlank()) {
            throw new IllegalArgumentException("L'arbre ne contient aucune personne à relier");
        }

        Person person = createPerson(genealogy, firstName, lastName, sex);
        if (relatedPerson != null) {
            switch (normalizedType) {
                case "parent" -> createUnionIn(genealogy, relatedPerson.id(), null).children().add(person.id());
                case "child" -> createUnionIn(genealogy, person.id(), null).children().add(relatedPerson.id());
                case "spouse" -> createUnionIn(genealogy, person.id(), relatedPerson.id());
                default -> throw new IllegalStateException("Type de relation non géré : " + normalizedType);
            }
        }
        touch(genealogy);
        return person;
    }

    private Person createPerson(Genealogy genealogy, String firstName, String lastName, Sex sex) {
        Set<String> existing = genealogy.allPersons().stream().map(Person::id).collect(Collectors.toCollection(HashSet::new));
        String id = SemanticIds.forPerson(firstName, lastName, null, existing);
        Person p = new Person(id, firstName, lastName, sex);
        genealogy.addPerson(p);
        return p;
    }

    @Override
    public Person update(String id, String firstName, String otherFirstNames, String lastName, Sex sex, String biography, String occupation, String birth, String birthPlace, String death, String deathPlace) {
        return update(id, firstName, otherFirstNames, lastName, sex, biography, occupation,
            birth, birthPlace, null, null, death, deathPlace, null, null);
    }

    @Override
    public Person update(String id, String firstName, String otherFirstNames, String lastName, Sex sex, String biography, String occupation,
                         String birth, String birthPlace, GeoPoint birthGeo, String birthGeoFailureReason,
                         String death, String deathPlace, GeoPoint deathGeo, String deathGeoFailureReason) {
        Genealogy genealogy = g();
        Person p = genealogy.person(id);
        if (p == null) throw new IllegalArgumentException("Personne introuvable : " + id);
        if (firstName != null) p.setFirstName(firstName);
        if (otherFirstNames != null) p.setOtherFirstNames(otherFirstNames);
        if (lastName != null) p.setLastName(lastName);
        if (sex != null) p.setSex(sex);
        if (biography != null) p.setBiography(biography);
        if (occupation != null) p.setOccupation(occupation);

        updateOrAddEvent(p, EventType.BIRTH, birth, birthPlace, birthGeo, birthGeoFailureReason);
        updateOrAddEvent(p, EventType.DEATH, death, deathPlace, deathGeo, deathGeoFailureReason);

        touch(genealogy);
        return p;
    }

    @Override
    public PersonEvent createEvent(String personId, EventType type, String date, String place, GeoPoint geo, String description) {
        return createEvent(personId, type, date, place, geo, null, description);
    }

    @Override
    public PersonEvent createEvent(String personId, EventType type, String date, String place, GeoPoint geo, String geoFailureReason, String description) {
        Genealogy genealogy = g();
        Person person = requirePerson(genealogy, personId);
        validateEditableEvent(type, place, geo, description);
        PersonEvent event = new PersonEvent(
            "event-" + UUID.randomUUID(), type, ApproximateDate.of(date), blankToNull(place), blankToNull(description), geo,
            geo == null ? blankToNull(geoFailureReason) : null
        );
        person.events().add(event);
        touch(genealogy);
        return event;
    }

    @Override
    public PersonEvent updateEvent(String personId, String eventId, EventType type, String date, String place, GeoPoint geo, String description) {
        return updateEvent(personId, eventId, type, date, place, geo, null, description);
    }

    @Override
    public PersonEvent updateEvent(String personId, String eventId, EventType type, String date, String place, GeoPoint geo, String geoFailureReason, String description) {
        Genealogy genealogy = g();
        Person person = requirePerson(genealogy, personId);
        validateEditableEvent(type, place, geo, description);
        int index = -1;
        for (int i = 0; i < person.events().size(); i++) {
            PersonEvent event = person.events().get(i);
            if (event.id().equals(eventId)) {
                if (!isEditableEvent(event.type())) throw new IllegalArgumentException("Seuls les lieux de vie, migrations et professions sont modifiables ici");
                index = i;
                break;
            }
        }
        if (index < 0) throw new IllegalArgumentException("Événement introuvable : " + eventId);
        PersonEvent updated = new PersonEvent(
            eventId, type, ApproximateDate.of(date), blankToNull(place), blankToNull(description), geo,
            geo == null ? blankToNull(geoFailureReason) : null
        );
        person.events().set(index, updated);
        touch(genealogy);
        return updated;
    }

    @Override
    public void deleteEvent(String personId, String eventId) {
        Genealogy genealogy = g();
        Person person = requirePerson(genealogy, personId);
        PersonEvent event = person.events().stream().filter(candidate -> candidate.id().equals(eventId)).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Événement introuvable : " + eventId));
        if (!isEditableEvent(event.type())) throw new IllegalArgumentException("Seuls les lieux de vie, migrations et professions sont supprimables ici");
        person.events().remove(event);
        touch(genealogy);
    }

    private Person requirePerson(Genealogy genealogy, String personId) {
        Person person = genealogy.person(personId);
        if (person == null) throw new IllegalArgumentException("Personne introuvable : " + personId);
        return person;
    }

    private void validateEditableEvent(EventType type, String place, GeoPoint geo, String description) {
        if (!isEditableEvent(type)) throw new IllegalArgumentException("Le type doit être RESIDENCE, MIGRATION ou OCCUPATION");
        if (isLocationEvent(type) && (place == null || place.isBlank())) throw new IllegalArgumentException("Le lieu est obligatoire");
        if (type == EventType.OCCUPATION && (description == null || description.isBlank())) throw new IllegalArgumentException("La profession est obligatoire");
        if (geo != null && (!Double.isFinite(geo.lat()) || geo.lat() < -90 || geo.lat() > 90
            || !Double.isFinite(geo.lng()) || geo.lng() < -180 || geo.lng() > 180)) {
            throw new IllegalArgumentException("Coordonnées géographiques invalides");
        }
    }

    private boolean isEditableEvent(EventType type) {
        return isLocationEvent(type) || type == EventType.OCCUPATION;
    }

    private boolean isLocationEvent(EventType type) {
        return type == EventType.RESIDENCE || type == EventType.MIGRATION;
    }

    private void updateOrAddEvent(Person p, EventType type, String dateStr, String placeStr, GeoPoint geo, String geoFailureReason) {
        if (dateStr == null && placeStr == null) return;
        PersonEvent existing = p.events().stream().filter(e -> e.type() == type).findFirst().orElse(null);
        ApproximateDate date = ApproximateDate.of(dateStr);
        if (existing != null) {
            p.events().remove(existing);
            if ((dateStr != null && !dateStr.isBlank()) || (placeStr != null && !placeStr.isBlank())) {
                String place = placeStr != null ? placeStr : existing.place();
                boolean placeUnchanged = java.util.Objects.equals(place, existing.place());
                GeoPoint resolvedGeo = geo;
                String resolvedFailureReason = geoFailureReason;
                if (resolvedGeo == null && blankToNull(resolvedFailureReason) == null && placeUnchanged) {
                    resolvedGeo = existing.geo();
                    resolvedFailureReason = existing.geoFailureReason();
                }
                p.events().add(new PersonEvent(existing.id(), type, date, place, existing.description(), resolvedGeo,
                    resolvedGeo == null ? blankToNull(resolvedFailureReason) : null));
            }
        } else if ((dateStr != null && !dateStr.isBlank()) || (placeStr != null && !placeStr.isBlank())) {
            p.events().add(new PersonEvent(java.util.UUID.randomUUID().toString(), type, date, placeStr, null, geo,
                geo == null ? blankToNull(geoFailureReason) : null));
        }
    }

    @Override
    public void delete(String id) {
        deleteAll(List.of(id));
    }

    @Override
    public void deleteAll(Collection<String> ids) {
        Genealogy genealogy = g();
        if (ids == null || ids.isEmpty()) throw new IllegalArgumentException("Aucune personne sélectionnée");
        Set<String> uniqueIds = new LinkedHashSet<>(ids);
        for (String id : uniqueIds) {
            if (id == null || genealogy.person(id) == null) throw new IllegalArgumentException("Personne introuvable : " + id);
        }
        if (genealogy.wouldDisconnectRemaining(uniqueIds)) {
            throw new IllegalArgumentException("La suppression détacherait des personnes non sélectionnées du reste de l'arbre");
        }
        for (String id : uniqueIds) genealogy.removePerson(id);
        touch(genealogy);
    }

    @Override
    public String createUnion(String a, String b) {
        Genealogy genealogy = g();
        Union u = createUnionIn(genealogy, a, b);
        touch(genealogy);
        return u.id();
    }

    private Union createUnionIn(Genealogy genealogy, String a, String b) {
        Set<String> existing = genealogy.allUnions().stream().map(Union::id).collect(Collectors.toCollection(HashSet::new));
        String id = SemanticIds.forUnion(a, b, existing);
        Union u = new Union(id, a, b);
        genealogy.addUnion(u);
        return u;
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

    @Override
    public List<Source> listSources() {
        return new ArrayList<>(g().allSources());
    }

    @Override
    public Source createSource(String title, String author, String publication, String repositoryName, String url) {
        if (title == null || title.isBlank()) throw new IllegalArgumentException("Titre requis");
        Genealogy genealogy = g();
        String id = "src-" + UUID.randomUUID().toString().substring(0, 8);
        Source s = new Source(id, title.trim(), blankToNull(author), blankToNull(publication), blankToNull(repositoryName), blankToNull(url));
        genealogy.addSource(s);
        touch(genealogy);
        return s;
    }

    @Override
    public Source updateSource(String sourceId, String title, String author, String publication, String repositoryName, String url) {
        if (title == null || title.isBlank()) throw new IllegalArgumentException("Titre requis");
        Genealogy genealogy = g();
        if (genealogy.source(sourceId) == null) throw new IllegalArgumentException("Source introuvable : " + sourceId);
        Source updated = new Source(sourceId, title.trim(), blankToNull(author), blankToNull(publication), blankToNull(repositoryName), blankToNull(url));
        genealogy.addSource(updated);
        touch(genealogy);
        return updated;
    }

    @Override
    public void deleteSource(String sourceId) {
        Genealogy genealogy = g();
        genealogy.removeSource(sourceId);
        touch(genealogy);
    }

    @Override
    public Citation addCitation(String personId, String sourceId, String page, String note, String scanUrl) {
        Genealogy genealogy = g();
        Person p = genealogy.person(personId);
        if (p == null) throw new IllegalArgumentException("Personne introuvable : " + personId);
        if (genealogy.source(sourceId) == null) throw new IllegalArgumentException("Source introuvable : " + sourceId);
        Citation c = new Citation("cit-" + UUID.randomUUID().toString().substring(0, 8), sourceId, blankToNull(page), blankToNull(note), blankToNull(scanUrl));
        p.citations().add(c);
        touch(genealogy);
        return c;
    }

    @Override
    public Citation updateCitation(String personId, String citationId, String sourceId, String page, String note, String scanUrl) {
        Genealogy genealogy = g();
        Person p = genealogy.person(personId);
        if (p == null) throw new IllegalArgumentException("Personne introuvable : " + personId);
        if (genealogy.source(sourceId) == null) throw new IllegalArgumentException("Source introuvable : " + sourceId);
        int idx = -1;
        for (int i = 0; i < p.citations().size(); i++) {
            if (p.citations().get(i).id().equals(citationId)) {
                idx = i;
                break;
            }
        }
        if (idx < 0) throw new IllegalArgumentException("Citation introuvable : " + citationId);
        Citation updated = new Citation(citationId, sourceId, blankToNull(page), blankToNull(note), blankToNull(scanUrl));
        p.citations().set(idx, updated);
        touch(genealogy);
        return updated;
    }

    @Override
    public void deleteCitation(String personId, String citationId) {
        Genealogy genealogy = g();
        Person p = genealogy.person(personId);
        if (p == null) throw new IllegalArgumentException("Personne introuvable : " + personId);
        p.citations().removeIf(c -> c.id().equals(citationId));
        touch(genealogy);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
