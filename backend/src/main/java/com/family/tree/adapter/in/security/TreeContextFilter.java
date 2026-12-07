package com.family.tree.adapter.in.security;

import com.family.tree.application.TreeAccessService;
import com.family.tree.application.TreeContext;
import com.family.tree.domain.model.TreeInfo;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;

/**
 * Résout l'arbre actif ({@code X-Tree-Id} ou défaut utilisateur) et remplit {@link TreeContext}.
 * S'exécute après l'authentification JWT.
 */
@Component
@Order(100)
public class TreeContextFilter extends OncePerRequestFilter {

    public static final String TREE_ID_HEADER = "X-Tree-Id";

    private final TreeAccessService treeAccess;

    public TreeContextFilter(TreeAccessService treeAccess) {
        this.treeAccess = treeAccess;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        String context = request.getContextPath() == null ? "" : request.getContextPath();
        String relative = path.startsWith(context) ? path.substring(context.length()) : path;
        return !relative.startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws IOException {
        try {
            String owner = resolveOwner();
            if (owner == null) {
                owner = "system";
            }
            String requested = request.getHeader(TREE_ID_HEADER);
            // GET /api/trees* : pas besoin d'arbre actif tant que la liste/création n'en dépend pas
            if (isTreesCollection(request)) {
                TreeContext.set(null, owner);
            } else {
                TreeInfo active = treeAccess.resolveActiveTree(owner, requested);
                TreeContext.set(active.id(), owner);
            }
            filterChain.doFilter(request, response);
        } catch (ResponseStatusException e) {
            response.sendError(e.getStatusCode().value(), e.getReason());
        } catch (Exception e) {
            response.sendError(HttpStatus.INTERNAL_SERVER_ERROR.value(), e.getMessage());
        } finally {
            TreeContext.clear();
        }
    }

    private static boolean isTreesCollection(HttpServletRequest request) {
        String path = request.getRequestURI();
        String context = request.getContextPath() == null ? "" : request.getContextPath();
        String relative = path.startsWith(context) ? path.substring(context.length()) : path;
        return "/api/trees".equals(relative) || relative.startsWith("/api/trees?");
    }

    private static String resolveOwner() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) return null;
        Object principal = auth.getPrincipal();
        if (principal instanceof Jwt jwt) {
            String sub = jwt.getSubject();
            return sub == null || sub.isBlank() ? null : sub;
        }
        String name = auth.getName();
        if (name == null || name.isBlank() || "anonymousUser".equals(name)) return null;
        return name;
    }
}
