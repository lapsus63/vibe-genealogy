package com.family.tree.domain.model;

/** Un événement biographique lié à une personne ou une union. */
public record PersonEvent(
    String id,
    EventType type,
    ApproximateDate date,
    String place,
    String description,
    GeoPoint geo,
    String geoFailureReason
) {
    public PersonEvent(String id, EventType type, ApproximateDate date, String place, String description) {
        this(id, type, date, place, description, null, null);
    }

    public PersonEvent(String id, EventType type, ApproximateDate date, String place, String description, GeoPoint geo) {
        this(id, type, date, place, description, geo, null);
    }
}
