package com.family.tree.adapter.in.rest;

import com.family.tree.domain.model.*;
import com.family.tree.domain.port.in.PersonEditing;
import com.family.tree.domain.port.in.RelationEditing;
import com.family.tree.domain.port.in.SourceEditing;
import com.family.tree.domain.port.in.TreeQuery;
import com.family.tree.application.TreeContext;
import com.family.tree.domain.port.out.MediaRepository;
import com.family.tree.domain.port.out.TreeRepository;
import com.family.tree.domain.service.KinshipCalculator;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.stream.Collectors;

/** Endpoints REST de l'arbre généalogique. */
@RestController
@RequestMapping("/api")
public class TreeController {

    private static final String FALLBACK_ROOT_ID = "luc-dupont-1972";

    private final TreeQuery treeQuery;
    private final PersonEditing personEditing;
    private final RelationEditing relationEditing;
    private final SourceEditing sourceEditing;
    private final MediaRepository media;
    private final TreeRepository trees;
    private final KinshipCalculator kinship = new KinshipCalculator();

    public TreeController(TreeQuery q, PersonEditing p, RelationEditing r, SourceEditing s, MediaRepository m, TreeRepository trees) {
        this.treeQuery = q;
        this.personEditing = p;
        this.relationEditing = r;
        this.sourceEditing = s;
        this.media = m;
        this.trees = trees;
    }

    @GetMapping("/tree")
    public TreeGraphDto fullTree() {
        Genealogy g = treeQuery.fullTree();
        String root = pickRoot(g);
        return TreeGraphDto.of(g, root, g.allPersons().stream().map(Person::id).collect(Collectors.toSet()), media);
    }

    @GetMapping("/tree/expand")
    public TreeGraphDto expand(
        @RequestParam String rootId,
        @RequestParam(defaultValue = "3") int ascendants,
        @RequestParam(defaultValue = "2") int descendants,
        @RequestParam(defaultValue = "MIXED") String mode
    ) {
        var sub = treeQuery.expand(rootId, ascendants, descendants, mode);
        return TreeGraphDto.of(treeQuery.fullTree(), rootId, sub.personIds(), media);
    }

    @GetMapping("/persons")
    public List<PersonDetailDto> allPersons() throws Exception {
        Genealogy g = treeQuery.fullTree();
        List<PersonDetailDto> out = new ArrayList<>();
        for (Person p : g.allPersons()) {
            out.add(PersonDetailDto.from(p, g, media.list(p.id())));
        }
        return out;
    }

    @GetMapping("/persons/{id}")
    public PersonDetailDto person(@PathVariable String id) throws Exception {
        Genealogy g = treeQuery.fullTree();
        Person p = g.person(id);
        if (p == null) throw new NoSuchElementException(id);
        return PersonDetailDto.from(p, g, media.list(id));
    }

    @PostMapping("/persons")
    public PersonDetailDto create(@RequestBody CreatePersonRequest req) throws Exception {
        Person p;
        try {
            p = personEditing.createWithRelation(req.firstName(), req.lastName(), req.sex(), req.relationType(), req.relatedPersonId());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, e.getMessage(), e);
        }
        return PersonDetailDto.from(p, treeQuery.fullTree(), List.of());
    }

    @PatchMapping("/persons/{id}")
    public PersonDetailDto update(@PathVariable String id, @RequestBody UpdatePersonRequest req) throws Exception {
        Person p = personEditing.update(
            id, req.firstName(), req.otherFirstNames(), req.lastName(), req.sex(),
            req.biography(), req.occupation(),
            req.birth(), req.birthPlace(), toGeoPoint(req.birthGeo()), req.birthGeoFailureReason(),
            req.death(), req.deathPlace(), toGeoPoint(req.deathGeo()), req.deathGeoFailureReason()
        );
        return PersonDetailDto.from(p, treeQuery.fullTree(), media.list(id));
    }

    @PostMapping("/persons/{id}/events")
    public EventDto createEvent(@PathVariable String id, @RequestBody EventRequest req) {
        try {
            return EventDto.from(personEditing.createEvent(
                id, req.type(), req.date(), req.place(), toGeoPoint(req.geo()), req.geoFailureReason(), req.description()
            ));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage(), e);
        }
    }

    @PutMapping("/persons/{id}/events/{eventId}")
    public EventDto updateEvent(@PathVariable String id, @PathVariable String eventId, @RequestBody EventRequest req) {
        try {
            return EventDto.from(personEditing.updateEvent(
                id, eventId, req.type(), req.date(), req.place(), toGeoPoint(req.geo()), req.geoFailureReason(), req.description()
            ));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage(), e);
        }
    }

    @DeleteMapping("/persons/{id}/events/{eventId}")
    public void deleteEvent(@PathVariable String id, @PathVariable String eventId) {
        try {
            personEditing.deleteEvent(id, eventId);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage(), e);
        }
    }

    private static GeoPoint toGeoPoint(GeoPointDto geo) {
        if (geo == null) return null;
        if (geo.lat() == null || geo.lng() == null) {
            throw new IllegalArgumentException("Les deux coordonnées sont obligatoires");
        }
        return new GeoPoint(geo.lat(), geo.lng());
    }

    @DeleteMapping("/persons/{id}")
    public void delete(@PathVariable String id) {
        try {
            personEditing.delete(id);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, e.getMessage(), e);
        }
    }

    @PostMapping("/persons/delete")
    public void deleteMany(@RequestBody DeletePersonsRequest req) {
        try {
            personEditing.deleteAll(req.ids());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, e.getMessage(), e);
        }
    }

    @PostMapping("/relations/unions")
    public Map<String, String> createUnion(@RequestBody CreateUnionRequest req) {
        return Map.of("unionId", relationEditing.createUnion(req.spouseA(), req.spouseB()));
    }

    @PostMapping("/relations/unions/{unionId}/children/{childId}")
    public void addChild(@PathVariable String unionId, @PathVariable String childId) {
        relationEditing.addChild(unionId, childId);
    }

    @DeleteMapping("/relations/unions/{unionId}/children/{childId}")
    public void removeChild(@PathVariable String unionId, @PathVariable String childId) {
        relationEditing.removeChild(unionId, childId);
    }

    @DeleteMapping("/relations/unions/{unionId}")
    public void deleteUnion(@PathVariable String unionId) {
        relationEditing.deleteUnion(unionId);
    }

    @GetMapping("/kinship")
    public KinshipCalculator.Kinship kinship(@RequestParam String fromId, @RequestParam String toId) {
        return kinship.compute(treeQuery.fullTree(), fromId, toId);
    }

    @GetMapping("/search")
    public List<PersonDetailDto> search(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String place,
        @RequestParam(required = false) Integer yearFrom,
        @RequestParam(required = false) Integer yearTo
    ) throws Exception {
        Genealogy g = treeQuery.fullTree();
        String needle = q == null ? "" : q.toLowerCase();
        String placeNeedle = place == null ? "" : place.toLowerCase();
        List<PersonDetailDto> out = new ArrayList<>();
        for (Person p : g.allPersons()) {
            if (!matchesSearch(p, needle, placeNeedle, yearFrom, yearTo)) continue;
            out.add(PersonDetailDto.from(p, g, media.list(p.id())));
        }
        return out;
    }

    @PostMapping("/persons/{id}/media")
    public MediaAsset uploadMedia(@PathVariable String id, @RequestParam("file") MultipartFile file) throws Exception {
        var kind = detectKind(file.getContentType());
        return media.store(id, file.getOriginalFilename(), kind, file.getInputStream());
    }

    @PutMapping("/persons/{personId}/profile-photo/{mediaId}")
    public void setProfilePhoto(@PathVariable String personId, @PathVariable String mediaId) throws Exception {
        try {
            media.setProfilePhoto(personId, mediaId);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage(), e);
        }
    }

    @DeleteMapping("/media/{personId}/{mediaId}")
    public void deleteMedia(@PathVariable String personId, @PathVariable String mediaId) throws Exception {
        media.delete(personId, mediaId);
    }

    @GetMapping("/media/{personId}/{filename:.+}")
    public ResponseEntity<InputStreamResource> serveMedia(
        @PathVariable String personId,
        @PathVariable String filename
    ) throws Exception {
        int dot = filename.lastIndexOf('.');
        String id = dot > 0 ? filename.substring(0, dot) : filename;
        MediaType contentType = org.springframework.http.MediaTypeFactory.getMediaType(filename)
            .orElse(MediaType.APPLICATION_OCTET_STREAM);
        return ResponseEntity.ok()
            .contentType(contentType)
            .body(new InputStreamResource(media.open(personId, id)));
    }

    @GetMapping("/sources")
    public List<SourceDto> listSources() {
        return sourceEditing.listSources().stream().map(SourceDto::from).toList();
    }

    @PostMapping("/sources")
    public SourceDto createSource(@RequestBody SourceRequest body) {
        return SourceDto.from(sourceEditing.createSource(
            body.title(), body.author(), body.publication(), body.repository(), body.url()
        ));
    }

    @PutMapping("/sources/{sourceId}")
    public SourceDto updateSource(@PathVariable String sourceId, @RequestBody SourceRequest body) {
        return SourceDto.from(sourceEditing.updateSource(
            sourceId, body.title(), body.author(), body.publication(), body.repository(), body.url()
        ));
    }

    @DeleteMapping("/sources/{sourceId}")
    public void deleteSource(@PathVariable String sourceId) {
        sourceEditing.deleteSource(sourceId);
    }

    @PostMapping("/persons/{personId}/citations")
    public CitationDto addCitation(@PathVariable String personId, @RequestBody CitationRequest body) {
        return CitationDto.from(sourceEditing.addCitation(
            personId, body.sourceId(), body.page(), body.note(), body.scanUrl()
        ));
    }

    @PutMapping("/persons/{personId}/citations/{citationId}")
    public CitationDto updateCitation(
        @PathVariable String personId,
        @PathVariable String citationId,
        @RequestBody CitationRequest body
    ) {
        return CitationDto.from(sourceEditing.updateCitation(
            personId, citationId, body.sourceId(), body.page(), body.note(), body.scanUrl()
        ));
    }

    @DeleteMapping("/persons/{personId}/citations/{citationId}")
    public void deleteCitation(@PathVariable String personId, @PathVariable String citationId) {
        sourceEditing.deleteCitation(personId, citationId);
    }

    /** Racine : defaultPersonId de l'arbre, sinon luc-dupont-1972, sinon premier id. */
    String pickRoot(Genealogy g) {
        String treeId = TreeContext.treeId();
        if (treeId != null) {
            var meta = trees.findMeta(treeId);
            if (meta.isPresent()) {
                String def = meta.get().defaultPersonId();
                if (def != null && g.person(def) != null) return def;
            }
        }
        if (g.person(FALLBACK_ROOT_ID) != null) return FALLBACK_ROOT_ID;
        return g.allPersons().stream()
            .map(Person::id)
            .sorted()
            .findFirst()
            .orElse(null);
    }

    private static boolean matchesSearch(
        Person p, String needle, String placeNeedle, Integer yearFrom, Integer yearTo
    ) {
        if (!needle.isEmpty()) {
            String hay = (p.firstName() + " " + Optional.ofNullable(p.otherFirstNames()).orElse("") + " " + p.lastName() + " "
                + Optional.ofNullable(p.biography()).orElse("") + " "
                + Optional.ofNullable(p.occupation()).orElse("") + " "
                + p.events().stream()
                    .map(event -> Optional.ofNullable(event.place()).orElse("") + " " + Optional.ofNullable(event.description()).orElse(""))
                    .collect(Collectors.joining(" "))).toLowerCase();
            if (!hay.contains(needle)) return false;
        }
        if (!placeNeedle.isEmpty()) {
            String places = p.events().stream()
                .map(e -> Optional.ofNullable(e.place()).orElse(""))
                .collect(Collectors.joining(" "))
                .toLowerCase();
            if (!places.contains(placeNeedle)) return false;
        }
        Integer by = yearOf(p.birthEvent());
        Integer dy = yearOf(p.deathEvent());
        if (yearFrom != null) {
            if ((by == null || by < yearFrom) && (dy == null || dy < yearFrom)) return false;
        }
        if (yearTo != null) {
            if (by != null && by > yearTo) return false;
        }
        return true;
    }

    private static Integer yearOf(PersonEvent e) {
        if (e == null || e.date() == null) return null;
        return e.date().year();
    }

    private MediaAsset.Kind detectKind(String mime) {
        if (mime == null) return MediaAsset.Kind.document;
        if (mime.startsWith("image/")) return MediaAsset.Kind.photo;
        if (mime.startsWith("audio/")) return MediaAsset.Kind.audio;
        if (mime.startsWith("video/")) return MediaAsset.Kind.video;
        return MediaAsset.Kind.document;
    }

    // ---- DTOs & requêtes -----------------------------------------------

    public record CreatePersonRequest(String firstName, String lastName, Sex sex, String relationType, String relatedPersonId) {}
    public record DeletePersonsRequest(List<String> ids) {}
    public record UpdatePersonRequest(
        String firstName, String otherFirstNames, String lastName, Sex sex, String biography, String occupation,
        String birth, String birthPlace, GeoPointDto birthGeo, String birthGeoFailureReason,
        String death, String deathPlace, GeoPointDto deathGeo, String deathGeoFailureReason
    ) {}
    public record EventRequest(EventType type, String date, String place, GeoPointDto geo, String geoFailureReason, String description) {}
    public record CreateUnionRequest(String spouseA, String spouseB) {}

    public record GeoPointDto(Double lat, Double lng) {}

    public record EventDto(
        String id,
        String type,
        String date,
        String place,
        GeoPointDto geo,
        String geoFailureReason,
        String description,
        List<String> citationIds
    ) {
        static EventDto from(PersonEvent e) {
            return new EventDto(
                e.id(),
                e.type().name(),
                e.date() != null ? e.date().raw() : null,
                e.place(),
                e.geo() != null ? new GeoPointDto(e.geo().lat(), e.geo().lng()) : null,
                e.geoFailureReason(),
                e.description(),
                null
            );
        }
    }

    public record SourceRequest(
        String title, String author, String publication, String repository, String url
    ) {}

    public record CitationRequest(
        String sourceId, String page, String note, String scanUrl
    ) {}

    public record SourceDto(
        String id, String title, String author, String publication, String repository, String url
    ) {
        static SourceDto from(Source s) {
            return new SourceDto(s.id(), s.title(), s.author(), s.publication(), s.repository(), s.url());
        }
    }

    public record CitationDto(
        String id, String sourceId, String page, String note, String scanUrl
    ) {
        static CitationDto from(Citation c) {
            return new CitationDto(c.id(), c.sourceId(), c.page(), c.note(), c.scanUrl());
        }
    }

    public record NodeDto(
        String id, String firstName, String otherFirstNames, String lastName, String sex,
        String birth, String death, String photoUrl
    ) {
        static NodeDto from(Person p, MediaRepository mediaRepo) {
            var b = p.birthEvent();
            var d = p.deathEvent();
            String photo = null;
            if (mediaRepo != null) {
                try {
                    photo = mediaRepo.list(p.id()).stream()
                        .filter(m -> m.kind() == MediaAsset.Kind.photo)
                        .map(m -> m.url().startsWith("/api/") ? m.url() : "/api/media/" + p.id() + "/" + m.id())
                        .findFirst()
                        .orElse(null);
                } catch (Exception ignored) {}
            }
            return new NodeDto(
                p.id(), p.firstName(), p.otherFirstNames(), p.lastName(), p.sex().name(),
                b != null && b.date() != null ? b.date().raw() : null,
                d != null && d.date() != null ? d.date().raw() : null,
                photo
            );
        }
    }

    public record EdgeDto(String id, String type, String source, String target, String unionId) {}

    public record TreeGraphDto(String rootId, List<NodeDto> nodes, List<EdgeDto> edges) {
        static TreeGraphDto of(Genealogy g, String rootId, Set<String> keep, MediaRepository mediaRepo) {
            var nodes = g.allPersons().stream().filter(p -> keep.contains(p.id())).map(p -> NodeDto.from(p, mediaRepo)).toList();
            List<EdgeDto> edges = new ArrayList<>();
            for (Union u : g.allUnions()) {
                if (u.spouseA() != null && u.spouseB() != null
                    && keep.contains(u.spouseA()) && keep.contains(u.spouseB())) {
                    edges.add(new EdgeDto("u-" + u.id(), "SPOUSE", u.spouseA(), u.spouseB(), u.id()));
                }
                for (String c : u.children()) {
                    if (!keep.contains(c)) continue;
                    if (u.spouseA() != null && keep.contains(u.spouseA())) {
                        edges.add(new EdgeDto("p-" + u.id() + "-" + c + "-a", "PARENT_CHILD", u.spouseA(), c, u.id()));
                    }
                    if (u.spouseB() != null && !u.spouseB().equals(u.spouseA()) && keep.contains(u.spouseB())) {
                        edges.add(new EdgeDto("p-" + u.id() + "-" + c + "-b", "PARENT_CHILD", u.spouseB(), c, u.id()));
                    }
                }
            }
            return new TreeGraphDto(rootId, nodes, edges);
        }
    }

    public record PersonDetailDto(
        String id, String firstName, String otherFirstNames, String lastName, String sex,
        String birth, String birthPlace, GeoPointDto birthGeo, String birthGeoFailureReason,
        String death, String deathPlace, GeoPointDto deathGeo, String deathGeoFailureReason,
        String occupation, String biography, String photoUrl,
        List<EventDto> events, List<MediaAsset> media,
        List<CitationDto> citations, List<SourceDto> sources,
        List<String> parents, List<String> spouses, List<String> children
    ) {
        static PersonDetailDto from(Person p, Genealogy g, List<MediaAsset> media) {
            var b = p.birthEvent();
            var d = p.deathEvent();
            String photoUrl = media.stream()
                .filter(m -> m.kind() == MediaAsset.Kind.photo)
                .map(m -> m.url().startsWith("/api/") ? m.url() : "/api/media/" + p.id() + "/" + m.id())
                .findFirst()
                .orElse(null);
            return new PersonDetailDto(
                p.id(), p.firstName(), p.otherFirstNames(), p.lastName(), p.sex().name(),
                b != null && b.date() != null ? b.date().raw() : null,
                b != null ? b.place() : null,
                b != null && b.geo() != null ? new GeoPointDto(b.geo().lat(), b.geo().lng()) : null,
                b != null ? b.geoFailureReason() : null,
                d != null && d.date() != null ? d.date().raw() : null,
                d != null ? d.place() : null,
                d != null && d.geo() != null ? new GeoPointDto(d.geo().lat(), d.geo().lng()) : null,
                d != null ? d.geoFailureReason() : null,
                p.occupation(), p.biography(), photoUrl,
                p.events().stream().map(EventDto::from).toList(),
                media,
                p.citations().stream().map(CitationDto::from).toList(),
                g.allSources().stream().map(SourceDto::from).toList(),
                g.parentsOf(p.id()), g.spousesOf(p.id()), g.childrenOf(p.id())
            );
        }
    }
}
