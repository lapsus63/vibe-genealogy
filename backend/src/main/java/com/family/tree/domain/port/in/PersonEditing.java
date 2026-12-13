package com.family.tree.domain.port.in;

import com.family.tree.domain.model.Person;
import com.family.tree.domain.model.EventType;
import com.family.tree.domain.model.GeoPoint;
import com.family.tree.domain.model.PersonEvent;
import com.family.tree.domain.model.Sex;

import java.util.Collection;

/** Cas d'usage d'édition d'une personne. */
public interface PersonEditing {
    Person createWithRelation(String firstName, String lastName, Sex sex, String relationType, String relatedPersonId);
    Person update(String id, String firstName, String otherFirstNames, String lastName, Sex sex, String biography, String occupation, String birth, String birthPlace, String death, String deathPlace);
    default Person update(String id, String firstName, String otherFirstNames, String lastName, Sex sex, String biography, String occupation,
                         String birth, String birthPlace, GeoPoint birthGeo, String birthGeoFailureReason,
                         String death, String deathPlace, GeoPoint deathGeo, String deathGeoFailureReason) {
        return update(id, firstName, otherFirstNames, lastName, sex, biography, occupation, birth, birthPlace, death, deathPlace);
    }
    PersonEvent createEvent(String personId, EventType type, String date, String place, GeoPoint geo, String description);
    default PersonEvent createEvent(String personId, EventType type, String date, String place, GeoPoint geo, String geoFailureReason, String description) {
        return createEvent(personId, type, date, place, geo, description);
    }
    PersonEvent updateEvent(String personId, String eventId, EventType type, String date, String place, GeoPoint geo, String description);
    default PersonEvent updateEvent(String personId, String eventId, EventType type, String date, String place, GeoPoint geo, String geoFailureReason, String description) {
        return updateEvent(personId, eventId, type, date, place, geo, description);
    }
    void deleteEvent(String personId, String eventId);
    void delete(String id);
    void deleteAll(Collection<String> ids);
}
