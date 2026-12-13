package com.family.tree;

import com.family.tree.adapter.out.gedcom.YamlFileAdapter;
import com.family.tree.adapter.out.persistence.SemanticIdRemapper;
import com.family.tree.domain.model.*;
import com.family.tree.domain.support.SemanticIds;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class YamlPersistenceTest {

    @Test
    void bootstrapYamlRoundTrip() throws Exception {
        YamlFileAdapter adapter = new YamlFileAdapter();
        Genealogy original;
        try (InputStream in = new ClassPathResource("bootstrap/demo/tree.yml").getInputStream()) {
            original = adapter.loadFresh(in);
        }
        assertTrue(original.allPersons().size() >= 20);
        assertNotNull(original.person("luc-dupont-1972"));
        assertTrue(original.childrenOf("luc-dupont-1972").containsAll(java.util.List.of("lea-dupont-2001", "hugo-dupont-2004")));

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        adapter.export(original, baos);
        Genealogy restored = adapter.loadFresh(new ByteArrayInputStream(baos.toByteArray()));
        assertEquals(original.allPersons().size(), restored.allPersons().size());
        assertEquals(original.allUnions().size(), restored.allUnions().size());
        assertEquals("Luc", restored.person("luc-dupont-1972").firstName());
        Union lucEmma = restored.union("luc-emma");
        assertNotNull(lucEmma);
        assertEquals("luc-dupont-1972", lucEmma.spouseA());
        assertEquals("emma-petit-1974", lucEmma.spouseB());
    }

    @Test
    void semanticIdsUniquify() {
        Set<String> existing = new HashSet<>();
        existing.add("jean-dupont-1920");
        String id = SemanticIds.forPerson("Jean", "Dupont", 1920, existing);
        assertEquals("jean-dupont-1920-2", id);
    }

    @Test
    void locationEventCoordinatesSurviveYamlRoundTrip() throws Exception {
        YamlFileAdapter adapter = new YamlFileAdapter();
        Genealogy original = new Genealogy();
        Person person = new Person("A", "Jean", "Dupont", Sex.M);
        person.setOtherFirstNames("Marie Anne");
        person.events().add(new PersonEvent(
            "A-MIGRATION", EventType.MIGRATION, ApproximateDate.of("1950"), "Paris", "Installation", new GeoPoint(48.8566, 2.3522)
        ));
        person.events().add(new PersonEvent(
            "A-RESIDENCE", EventType.RESIDENCE, ApproximateDate.of("1955"), "Lieu inconnu", null, null, "Aucun résultat trouvé."
        ));
        original.addPerson(person);

        ByteArrayOutputStream output = new ByteArrayOutputStream();
        adapter.export(original, output);
        Genealogy restored = adapter.loadFresh(new ByteArrayInputStream(output.toByteArray()));

        assertEquals(new GeoPoint(48.8566, 2.3522), restored.person("A").events().get(0).geo());
        assertEquals("Aucun résultat trouvé.", restored.person("A").events().get(1).geoFailureReason());
        assertEquals("Marie Anne", restored.person("A").otherFirstNames());
    }

    @Test
    void remapperConvertsGedcomStyleIds() {
        Genealogy g = new Genealogy();
        Person a = new Person("I1", "Jean", "Dupont", Sex.M);
        a.events().add(new PersonEvent("I1-BIRTH", EventType.BIRTH, ApproximateDate.of("1920"), null, null));
        Person b = new Person("I2", "Marie", "Martin", Sex.F);
        g.addPerson(a);
        g.addPerson(b);
        Union u = new Union("F1", "I1", "I2");
        g.addUnion(u);

        SemanticIdRemapper.Result result = SemanticIdRemapper.remap(g);
        assertEquals("jean-dupont-1920", result.remap().get("I1"));
        assertTrue(result.remap().get("I2").startsWith("marie-martin"));
        assertNotNull(result.genealogy().person("jean-dupont-1920"));
        assertNull(result.genealogy().person("I1"));
    }
}
