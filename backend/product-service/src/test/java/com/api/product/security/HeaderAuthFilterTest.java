package com.api.product.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

class HeaderAuthFilterTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void setsSellerAuthenticationFromHeaders() throws Exception {
        HeaderAuthFilter filter = new HeaderAuthFilter("X-User-Id", "X-User-Role");
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-User-Id", "seller-1");
        request.addHeader("X-User-Role", "seller");

        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getPrincipal())
                .isEqualTo("seller-1");
        assertThat(SecurityContextHolder.getContext().getAuthentication().getAuthorities())
                .extracting(Object::toString)
                .containsExactly("ROLE_SELLER");
    }

    @Test
    void ignoresMissingAndInvalidHeaders() throws Exception {
        HeaderAuthFilter filter = new HeaderAuthFilter("X-User-Id", "X-User-Role");
        MockHttpServletRequest missingUser = new MockHttpServletRequest();
        missingUser.addHeader("X-User-Role", "SELLER");

        filter.doFilter(missingUser, new MockHttpServletResponse(), new MockFilterChain());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();

        MockHttpServletRequest invalidRole = new MockHttpServletRequest();
        invalidRole.addHeader("X-User-Id", "user-1");
        invalidRole.addHeader("X-User-Role", "ADMIN");

        filter.doFilter(invalidRole, new MockHttpServletResponse(), new MockFilterChain());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void ignoresBlankUserAndMissingRoleHeaders() throws Exception {
        HeaderAuthFilter filter = new HeaderAuthFilter("X-User-Id", "X-User-Role");
        MockHttpServletRequest blankUser = new MockHttpServletRequest();
        blankUser.addHeader("X-User-Id", "   ");
        blankUser.addHeader("X-User-Role", "SELLER");

        filter.doFilter(blankUser, new MockHttpServletResponse(), new MockFilterChain());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();

        MockHttpServletRequest missingRole = new MockHttpServletRequest();
        missingRole.addHeader("X-User-Id", "seller-1");
        filter.doFilter(missingRole, new MockHttpServletResponse(), new MockFilterChain());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }
}
