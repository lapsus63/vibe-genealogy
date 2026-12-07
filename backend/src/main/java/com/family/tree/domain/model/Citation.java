package com.family.tree.domain.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

/** Citation reliant une personne à une {@link Source} avec référence de page, note ou scan. */
public record Citation(
    @JsonProperty("id") String id,
    @JsonProperty("sourceId") String sourceId,
    @JsonProperty("page") String page,
    @JsonProperty("note") String note,
    @JsonProperty("scanUrl") String scanUrl
) {
    @JsonCreator
    public Citation {}
}
