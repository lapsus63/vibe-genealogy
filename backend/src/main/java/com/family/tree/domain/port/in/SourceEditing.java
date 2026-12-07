package com.family.tree.domain.port.in;

import com.family.tree.domain.model.Citation;
import com.family.tree.domain.model.Source;

import java.util.List;

/** Cas d'usage de gestion des sources documentaires et des citations d'une personne. */
public interface SourceEditing {

    List<Source> listSources();

    Source createSource(String title, String author, String publication, String repository, String url);

    Source updateSource(String sourceId, String title, String author, String publication, String repository, String url);

    void deleteSource(String sourceId);

    Citation addCitation(String personId, String sourceId, String page, String note, String scanUrl);

    Citation updateCitation(String personId, String citationId, String sourceId, String page, String note, String scanUrl);

    void deleteCitation(String personId, String citationId);
}
