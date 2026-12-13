package com.family.tree.adapter.out.gedcom;

import com.family.tree.domain.model.*;
import com.family.tree.domain.port.out.FileFormatAdapter;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import com.fasterxml.jackson.dataformat.yaml.YAMLGenerator;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Import/export YAML éditable (source de vérité runtime).
 * Format liste avec IDs sémantiques et {@code spouses: [a, b]} pour les unions.
 */
@Component
public class YamlFileAdapter implements FileFormatAdapter {

    private final ObjectMapper mapper;

    public YamlFileAdapter() {
        YAMLFactory factory = new YAMLFactory()
            .disable(YAMLGenerator.Feature.WRITE_DOC_START_MARKER)
            .enable(YAMLGenerator.Feature.MINIMIZE_QUOTES);
        this.mapper = new ObjectMapper(factory)
            .findAndRegisterModules()
            .setDefaultPropertyInclusion(JsonInclude.Include.NON_NULL)
            .enable(SerializationFeature.INDENT_OUTPUT);
    }

    @Override
    public String format() {
        return "yml";
    }

    @Override
    public int importInto(Genealogy target, InputStream in) throws Exception {
        YamlDocument doc = mapper.readValue(in, YamlDocument.class);
        Genealogy incoming = toGenealogy(doc);
        int count = 0;
        for (Person p : incoming.allPersons()) {
            if (target.person(p.id()) == null) {
                target.addPerson(p);
                count++;
            }
        }
        for (Union u : incoming.allUnions()) {
            if (target.union(u.id()) == null) {
                target.addUnion(u);
                count++;
            }
        }
        for (Source s : incoming.allSources()) {
            if (target.source(s.id()) == null) {
                target.addSource(s);
            }
        }
        return count;
    }

    @Override
    public void export(Genealogy source, OutputStream out) throws Exception {
        mapper.writeValue(out, fromGenealogy(source));
    }

    /** Charge un YAML dans un agrégat neuf. */
    public Genealogy loadFresh(InputStream in) throws Exception {
        return toGenealogy(mapper.readValue(in, YamlDocument.class));
    }

    public void write(Genealogy source, OutputStream out) throws Exception {
        export(source, out);
    }

    public Genealogy toGenealogy(YamlDocument doc) {
        Genealogy g = new Genealogy();
        if (doc.persons != null) {
            for (YamlPerson yp : doc.persons) {
                if (yp == null || yp.id == null || yp.id.isBlank()) continue;
                Sex sex = Sex.U;
                if (yp.sex != null && !yp.sex.isBlank()) {
                    try {
                        sex = Sex.valueOf(yp.sex.trim().toUpperCase());
                    } catch (IllegalArgumentException ignored) {
                        sex = Sex.U;
                    }
                }
                Person p = new Person(yp.id, yp.firstName, yp.otherFirstNames, yp.lastName, sex, yp.biography, yp.occupation, null, null, null);
                if (yp.events != null) {
                    for (YamlEvent ye : yp.events) {
                        PersonEvent pe = toEvent(yp.id, ye);
                        if (pe != null) p.events().add(pe);
                    }
                }
                if (yp.citations != null) {
                    for (YamlCitation yc : yp.citations) {
                        Citation c = toCitation(yc);
                        if (c != null) p.citations().add(c);
                    }
                }
                g.addPerson(p);
            }
        }
        if (doc.unions != null) {
            for (YamlUnion yu : doc.unions) {
                if (yu == null || yu.id == null || yu.id.isBlank()) continue;
                String a = null;
                String b = null;
                if (yu.spouses != null && !yu.spouses.isEmpty()) {
                    a = yu.spouses.get(0);
                    if (yu.spouses.size() > 1) b = yu.spouses.get(1);
                } else {
                    a = yu.spouseA;
                    b = yu.spouseB;
                }
                Union u = new Union(yu.id, a, b, yu.children, null);
                if (yu.events != null) {
                    for (YamlEvent ye : yu.events) {
                        PersonEvent pe = toEvent(yu.id, ye);
                        if (pe != null) u.events().add(pe);
                    }
                }
                g.addUnion(u);
            }
        }
        if (doc.sources != null) {
            for (YamlSource ys : doc.sources) {
                if (ys == null || ys.id == null || ys.id.isBlank() || ys.title == null || ys.title.isBlank()) continue;
                g.addSource(new Source(
                    ys.id,
                    ys.title,
                    blankToNull(ys.author),
                    blankToNull(ys.publication),
                    blankToNull(ys.repository),
                    blankToNull(ys.url)
                ));
            }
        }
        return g;
    }

    public YamlDocument fromGenealogy(Genealogy source) {
        YamlDocument doc = new YamlDocument();
        doc.persons = new ArrayList<>();
        for (var e : source.personsMap().entrySet()) {
            Person p = e.getValue();
            if (p == null) continue;
            YamlPerson yp = new YamlPerson();
            yp.id = (p.id() != null && !p.id().isBlank()) ? p.id() : e.getKey();
            yp.firstName = p.firstName();
            yp.otherFirstNames = blankToNull(p.otherFirstNames());
            yp.lastName = p.lastName();
            yp.sex = p.sex() == null ? "U" : p.sex().name();
            yp.biography = blankToNull(p.biography());
            yp.occupation = blankToNull(p.occupation());
            if (!p.events().isEmpty()) {
                yp.events = p.events().stream().map(this::fromEvent).toList();
            }
            if (!p.citations().isEmpty()) {
                yp.citations = p.citations().stream().map(this::fromCitation).toList();
            }
            doc.persons.add(yp);
        }
        doc.unions = new ArrayList<>();
        for (var e : source.unionsMap().entrySet()) {
            Union u = e.getValue();
            if (u == null) continue;
            YamlUnion yu = new YamlUnion();
            yu.id = (u.id() != null && !u.id().isBlank()) ? u.id() : e.getKey();
            List<String> spouses = new ArrayList<>();
            if (u.spouseA() != null) spouses.add(u.spouseA());
            if (u.spouseB() != null) spouses.add(u.spouseB());
            yu.spouses = spouses.isEmpty() ? null : spouses;
            yu.children = u.children().isEmpty() ? null : new ArrayList<>(u.children());
            if (!u.events().isEmpty()) {
                yu.events = u.events().stream().map(this::fromEvent).toList();
            }
            doc.unions.add(yu);
        }
        if (!source.allSources().isEmpty()) {
            doc.sources = source.allSources().stream().map(this::fromSource).toList();
        }
        return doc;
    }

    private PersonEvent toEvent(String ownerId, YamlEvent ye) {
        if (ye == null || ye.type == null || ye.type.isBlank()) return null;
        EventType type;
        try {
            type = EventType.valueOf(ye.type.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            type = EventType.CUSTOM;
        }
        String id = (ye.id == null || ye.id.isBlank())
            ? ownerId + "-" + type.name() + "-" + UUID.randomUUID().toString().substring(0, 6)
            : ye.id;
        return new PersonEvent(id, type, ApproximateDate.of(ye.date), ye.place, ye.description, ye.geo, ye.geoFailureReason);
    }

    private YamlEvent fromEvent(PersonEvent e) {
        YamlEvent ye = new YamlEvent();
        ye.id = e.id();
        ye.type = e.type().name();
        ye.date = e.date() != null ? e.date().raw() : null;
        ye.place = e.place();
        ye.description = e.description();
        ye.geo = e.geo();
        ye.geoFailureReason = e.geoFailureReason();
        return ye;
    }

    private Citation toCitation(YamlCitation yc) {
        if (yc == null || yc.sourceId == null || yc.sourceId.isBlank()) return null;
        String id = (yc.id == null || yc.id.isBlank())
            ? "cit-" + UUID.randomUUID().toString().substring(0, 8)
            : yc.id;
        return new Citation(id, yc.sourceId, blankToNull(yc.page), blankToNull(yc.note), blankToNull(yc.scanUrl));
    }

    private YamlCitation fromCitation(Citation c) {
        YamlCitation yc = new YamlCitation();
        yc.id = c.id();
        yc.sourceId = c.sourceId();
        yc.page = blankToNull(c.page());
        yc.note = blankToNull(c.note());
        yc.scanUrl = blankToNull(c.scanUrl());
        return yc;
    }

    private YamlSource fromSource(Source s) {
        YamlSource ys = new YamlSource();
        ys.id = s.id();
        ys.title = s.title();
        ys.author = blankToNull(s.author());
        ys.publication = blankToNull(s.publication());
        ys.repository = blankToNull(s.repository());
        ys.url = blankToNull(s.url());
        return ys;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class YamlDocument {
        public List<YamlPerson> persons;
        public List<YamlUnion> unions;
        public List<YamlSource> sources;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class YamlPerson {
        public String id;
        public String firstName;
        public String otherFirstNames;
        public String lastName;
        public String sex;
        public String biography;
        public String occupation;
        public List<YamlEvent> events;
        public List<YamlCitation> citations;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class YamlUnion {
        public String id;
        public List<String> spouses;
        public String spouseA;
        public String spouseB;
        public List<String> children;
        public List<YamlEvent> events;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class YamlEvent {
        public String id;
        public String type;
        public String date;
        public String place;
        public String description;
        public GeoPoint geo;
        public String geoFailureReason;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class YamlSource {
        public String id;
        public String title;
        public String author;
        public String publication;
        public String repository;
        public String url;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class YamlCitation {
        public String id;
        public String sourceId;
        public String page;
        public String note;
        public String scanUrl;
    }
}
