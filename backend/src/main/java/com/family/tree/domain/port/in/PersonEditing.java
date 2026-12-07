package com.family.tree.domain.port.in;

import com.family.tree.domain.model.Person;
import com.family.tree.domain.model.Sex;

import java.util.Collection;

/** Cas d'usage d'édition d'une personne. */
public interface PersonEditing {
    Person createWithRelation(String firstName, String lastName, Sex sex, String relationType, String relatedPersonId);
    Person update(String id, String firstName, String lastName, Sex sex, String biography, String occupation, String birth, String birthPlace, String death, String deathPlace);
    void delete(String id);
    void deleteAll(Collection<String> ids);
}
