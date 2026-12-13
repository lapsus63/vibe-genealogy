package com.family.tree.domain.model;

import com.fasterxml.jackson.annotation.JsonAutoDetect;
import com.fasterxml.jackson.annotation.JsonGetter;
import com.fasterxml.jackson.annotation.JsonSetter;

import java.util.*;

/**
 * Racine agrégat : contient toutes les personnes et unions de l'arbre.
 * Ce container est manipulé exclusivement via {@link com.family.tree.domain.port.in.PersonEditing}
 * et {@link com.family.tree.domain.port.in.RelationEditing}.
 */
@JsonAutoDetect(getterVisibility = JsonAutoDetect.Visibility.ANY)
public class Genealogy {
    private final Map<String, Person> persons = new LinkedHashMap<>();
    private final Map<String, Union> unions = new LinkedHashMap<>();
    private final Map<String, Source> sources = new LinkedHashMap<>();

    public Genealogy() {}

    @JsonGetter("persons")
    public Map<String, Person> personsMap() { return persons; }

    @JsonSetter("persons")
    public void setPersons(Map<String, Person> incoming) {
        if (incoming == null) return;
        for (Map.Entry<String, Person> e : incoming.entrySet()) {
            Person p = e.getValue();
            if (p == null) continue;
            String key = e.getKey();
            if (p.id() == null || p.id().isBlank() || !p.id().equals(key)) {
                Person fixed = new Person(
                    key, p.firstName(), p.otherFirstNames(), p.lastName(), p.sex(),
                    p.biography(), p.occupation(), p.events(), p.media(), p.citations()
                );
                this.persons.put(key, fixed);
            } else {
                this.persons.put(key, p);
            }
        }
    }

    @JsonGetter("unions")
    public Map<String, Union> unionsMap() { return unions; }

    @JsonSetter("unions")
    public void setUnions(Map<String, Union> incoming) {
        if (incoming == null) return;
        for (Map.Entry<String, Union> e : incoming.entrySet()) {
            Union u = e.getValue();
            if (u == null) continue;
            String key = e.getKey();
            if (u.id() == null || u.id().isBlank() || !u.id().equals(key)) {
                Union fixed = new Union(key, u.spouseA(), u.spouseB(), u.children(), u.events());
                this.unions.put(key, fixed);
            } else {
                this.unions.put(key, u);
            }
        }
    }

    @JsonGetter("sources")
    public Map<String, Source> sourcesMap() { return sources; }

    @JsonSetter("sources")
    public void setSources(Map<String, Source> incoming) {
        if (incoming == null) return;
        for (Map.Entry<String, Source> e : incoming.entrySet()) {
            Source s = e.getValue();
            if (s == null) continue;
            String key = e.getKey();
            if (s.id() == null || s.id().isBlank() || !s.id().equals(key)) {
                this.sources.put(key, new Source(key, s.title(), s.author(), s.publication(), s.repository(), s.url()));
            } else {
                this.sources.put(key, s);
            }
        }
    }

    public Collection<Person> allPersons() { return persons.values(); }
    public Collection<Union> allUnions() { return unions.values(); }
    public Collection<Source> allSources() { return sources.values(); }

    public Person person(String id) { return persons.get(id); }
    public Union union(String id) { return unions.get(id); }
    public Source source(String id) { return sources.get(id); }

    public void addPerson(Person p) { persons.put(p.id(), p); }
    public void removePerson(String id) {
        persons.remove(id);
        for (Union u : new ArrayList<>(unions.values())) {
            u.children().remove(id);
            if (id.equals(u.spouseA()) || id.equals(u.spouseB())) unions.remove(u.id());
        }
    }

    public boolean wouldDisconnectRemaining(Collection<String> removedIds) {
        Set<String> removed = new HashSet<>(removedIds);
        Map<String, Set<String>> originalGraph = relationshipGraph(Set.of());
        Map<String, Set<String>> remainingGraph = relationshipGraph(removed);
        Set<String> visited = new HashSet<>();

        for (String personId : originalGraph.keySet()) {
            if (!visited.add(personId)) continue;
            Set<String> component = connectedFrom(personId, originalGraph, Set.of());
            visited.addAll(component);
            List<String> survivors = component.stream().filter(id -> !removed.contains(id)).toList();
            if (survivors.size() < 2) continue;

            Set<String> connectedSurvivors = connectedFrom(survivors.get(0), remainingGraph, removed);
            if (!connectedSurvivors.containsAll(survivors)) return true;
        }
        return false;
    }

    private Map<String, Set<String>> relationshipGraph(Set<String> removed) {
        Map<String, Set<String>> graph = new LinkedHashMap<>();
        for (String id : persons.keySet()) {
            if (!removed.contains(id)) graph.put(id, new LinkedHashSet<>());
        }
        for (Union union : unions.values()) {
            if (removed.contains(union.spouseA()) || removed.contains(union.spouseB())) continue;
            connect(graph, union.spouseA(), union.spouseB());
            for (String childId : union.children()) {
                connect(graph, union.spouseA(), childId);
                connect(graph, union.spouseB(), childId);
            }
        }
        return graph;
    }

    private static void connect(Map<String, Set<String>> graph, String first, String second) {
        if (first == null || second == null || !graph.containsKey(first) || !graph.containsKey(second)) return;
        graph.get(first).add(second);
        graph.get(second).add(first);
    }

    private static Set<String> connectedFrom(String start, Map<String, Set<String>> graph, Set<String> excluded) {
        Set<String> connected = new HashSet<>();
        Deque<String> pending = new ArrayDeque<>();
        if (!excluded.contains(start) && graph.containsKey(start)) {
            connected.add(start);
            pending.add(start);
        }
        while (!pending.isEmpty()) {
            for (String neighbor : graph.get(pending.removeFirst())) {
                if (!excluded.contains(neighbor) && connected.add(neighbor)) pending.addLast(neighbor);
            }
        }
        return connected;
    }

    public void addUnion(Union u) { unions.put(u.id(), u); }
    public void removeUnion(String id) { unions.remove(id); }
    public void addSource(Source s) { sources.put(s.id(), s); }
    public void removeSource(String id) {
        sources.remove(id);
        for (Person p : persons.values()) {
            p.citations().removeIf(c -> id.equals(c.sourceId()));
        }
    }

    /** Retourne les parents d'une personne (au plus 2, via les unions). */
    public List<String> parentsOf(String childId) {
        Set<String> out = new LinkedHashSet<>();
        for (Union u : unions.values()) {
            if (u.children().contains(childId)) {
                if (u.spouseA() != null) out.add(u.spouseA());
                if (u.spouseB() != null) out.add(u.spouseB());
            }
        }
        return new ArrayList<>(out);
    }

    public List<String> childrenOf(String parentId) {
        Set<String> out = new LinkedHashSet<>();
        for (Union u : unions.values()) {
            if (parentId.equals(u.spouseA()) || parentId.equals(u.spouseB())) {
                out.addAll(u.children());
            }
        }
        return new ArrayList<>(out);
    }

    public List<String> spousesOf(String personId) {
        Set<String> out = new LinkedHashSet<>();
        for (Union u : unions.values()) {
            if (personId.equals(u.spouseA()) && u.spouseB() != null) out.add(u.spouseB());
            else if (personId.equals(u.spouseB()) && u.spouseA() != null) out.add(u.spouseA());
        }
        return new ArrayList<>(out);
    }
}
