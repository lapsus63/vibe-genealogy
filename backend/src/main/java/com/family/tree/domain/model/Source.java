package com.family.tree.domain.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

/** Source documentaire (registre d'état civil, ouvrage, archive) partagée dans un arbre. */
public record Source(
    @JsonProperty("id") String id,
    @JsonProperty("title") String title,
    @JsonProperty("author") String author,
    @JsonProperty("publication") String publication,
    @JsonProperty("repository") String repository,
    @JsonProperty("url") String url
) {
    @JsonCreator
    public Source {}
}
