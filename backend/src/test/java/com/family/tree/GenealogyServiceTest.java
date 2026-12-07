package com.family.tree;

import com.family.tree.application.GenealogyService;
import com.family.tree.application.TreeContext;
import com.family.tree.domain.model.Genealogy;
import com.family.tree.domain.model.Person;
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
}