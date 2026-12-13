package com.family.tree;

import com.family.tree.application.GenealogyService;
import com.family.tree.application.TreeContext;
import com.family.tree.domain.model.Genealogy;
import com.family.tree.domain.model.EventType;
import com.family.tree.domain.model.GeoPoint;
import com.family.tree.domain.model.Person;
import com.family.tree.domain.model.PersonEvent;
import com.family.tree.domain.model.Sex;
import com.family.tree.domain.model.Union;
import com.family.tree.domain.port.out.TreeRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GenealogyServiceTest {

    private static final String TREE_ID = "owner/tree";
    private Genealogy genealogy;
    private GenealogyService service;

    @BeforeEach
    void setUp() {
        genealogy = new Genealogy();
        genealogy.addPerson(new Person("A", "Jean", "Dupont", Sex.M));
        genealogy.addPerson(new Person("B", "Marie", "Martin", Sex.F));
        genealogy.addPerson(new Person("C", "Pierre", "Dupont", Sex.M));
        genealogy.addPerson(new Person("D", "Sylvie", "Bernard", Sex.F));
        genealogy.addPerson(new Person("E", "Luc", "Dupont", Sex.M));

        Union firstUnion = new Union("U1", "A", "B");
        firstUnion.children().add("C");
        Union secondUnion = new Union("U2", "C", "D");
        secondUnion.children().add("E");
        genealogy.addUnion(firstUnion);
        genealogy.addUnion(secondUnion);

        TreeRepository repository = mock(TreeRepository.class);
        when(repository.load(TREE_ID)).thenReturn(genealogy);
        service = new GenealogyService(repository);
        TreeContext.set(TREE_ID, "owner");
    }

    @AfterEach
    void tearDown() {
        TreeContext.clear();
    }

    @Test
    void deletingPersonThatWouldSplitTheRemainingTreeIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> service.delete("C"));
    }

    @Test
    void deletingConnectedGroupIsAllowedWhenRemainingPeopleStayConnected() {
        service.deleteAll(java.util.List.of("A", "B"));

        assertTrue(genealogy.allPersons().stream().noneMatch(person -> person.id().equals("A") || person.id().equals("B")));
    }

    @Test
    void creatingPersonInNonEmptyTreeRequiresRelation() {
        assertThrows(IllegalArgumentException.class, () -> service.createWithRelation("Nina", "Dupont", Sex.F, null, null));
        assertTrue(genealogy.allPersons().stream().noneMatch(person -> person.firstName().equals("Nina")));
    }

    @Test
    void creatingPersonWithParentRelationAddsPersonAndLinkTogether() {
        Person created = service.createWithRelation("Nina", "Dupont", Sex.F, "parent", "A");

        assertTrue(genealogy.person(created.id()) != null);
        assertTrue(genealogy.parentsOf(created.id()).contains("A"));
        Union parentUnion = genealogy.allUnions().stream()
                .filter(union -> union.children().contains(created.id()))
                .findFirst()
                .orElseThrow();
        assertTrue(parentUnion.spouseB() == null);
        assertEquals(java.util.List.of("A"), genealogy.parentsOf(created.id()));
    }

    @Test
    void personOtherFirstNamesCanBeUpdated() {
        service.update("A", null, "Marie Anne", null, null, null, null, null, null, null, null);

        assertEquals("Marie Anne", genealogy.person("A").otherFirstNames());
    }

    @Test
    void personLocationEventsCanBeCreatedUpdatedAndDeleted() {
        PersonEvent created = service.createEvent(
                "A", EventType.RESIDENCE, "1945", "Lyon", new GeoPoint(45.764, 4.8357), "Installation"
        );

        assertEquals("Lyon", created.place());
        assertEquals(1945, created.date().year());
        assertEquals(new GeoPoint(45.764, 4.8357), created.geo());

        PersonEvent updated = service.updateEvent(
                "A", created.id(), EventType.MIGRATION, "1950", "Paris", new GeoPoint(48.8566, 2.3522), "Déménagement"
        );
        assertEquals(created.id(), updated.id());
        assertEquals(EventType.MIGRATION, updated.type());
        assertEquals("Paris", updated.place());

        service.deleteEvent("A", created.id());
        assertTrue(genealogy.person("A").events().stream().noneMatch(event -> event.id().equals(created.id())));
    }

    @Test
    void occupationEventsCanBeCreatedUpdatedAndDeletedWithoutAPlace() {
        PersonEvent created = service.createEvent("A", EventType.OCCUPATION, "1945", null, null, "Menuisier");

        assertEquals("Menuisier", created.description());
        assertEquals(1945, created.date().year());
        assertEquals(null, created.place());

        PersonEvent updated = service.updateEvent("A", created.id(), EventType.OCCUPATION, "1950", null, null, "Charpentier");
        assertEquals("Charpentier", updated.description());

        service.deleteEvent("A", created.id());
        assertTrue(genealogy.person("A").events().stream().noneMatch(event -> event.id().equals(created.id())));
    }

    @Test
    void locationEventKeepsGeocodingFailureReason() {
        PersonEvent created = service.createEvent(
                "A", EventType.RESIDENCE, "1945", "Unknown Village", null, "Aucun résultat trouvé.", null
        );

        assertEquals("Aucun résultat trouvé.", created.geoFailureReason());

        PersonEvent updated = service.updateEvent(
                "A", created.id(), EventType.RESIDENCE, "1945", "Unknown Village, France", null,
                "Précisez la commune et le pays.", null
        );
        assertEquals("Précisez la commune et le pays.", updated.geoFailureReason());
        assertEquals("Unknown Village, France", updated.place());
    }

    @Test
    void birthPlaceCoordinatesAndFailureReasonAreUpdatedTogether() {
        service.update("A", null, null, null, null, null, null,
                "1920", "Lyon, France", new GeoPoint(45.764, 4.8357), null,
                null, null, null, null);
        assertEquals(new GeoPoint(45.764, 4.8357), genealogy.person("A").birthEvent().geo());

        service.update("A", null, null, null, null, null, null,
                "1920", "Lieu inconnu", null, "Aucun résultat trouvé.",
                null, null, null, null);
        assertEquals("Aucun résultat trouvé.", genealogy.person("A").birthEvent().geoFailureReason());
        assertEquals(null, genealogy.person("A").birthEvent().geo());
    }

    @Test
    void locationEventsRequireAPlaceAndValidCoordinates() {
        assertThrows(IllegalArgumentException.class, () -> service.createEvent(
                "A", EventType.RESIDENCE, "1945", " ", null, null
        ));
        assertThrows(IllegalArgumentException.class, () -> service.createEvent(
                "A", EventType.MIGRATION, "1945", "Lyon", new GeoPoint(100, 4), null
        ));
        assertThrows(IllegalArgumentException.class, () -> service.createEvent(
                "A", EventType.OCCUPATION, "1945", null, null, " "
        ));
    }
}