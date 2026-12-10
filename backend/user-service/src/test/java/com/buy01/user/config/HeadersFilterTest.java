package com.buy01.user.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

class HeadersFilterTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void authenticatesHeadersWhenPresent() throws Exception {
        HeadersFilter filter = configuredFilter();
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-User-Id", "seller-1");
        request.addHeader("X-User-Role", "SELLER");

        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getPrincipal())
                .isEqualTo("seller-1");
        assertThat(SecurityContextHolder.getContext().getAuthentication().getAuthorities())
                .extracting(Object::toString)
                .containsExactly("ROLE_SELLER");
    }

    @Test
    void continuesWithoutAuthenticationWhenHeaderMissing() throws Exception {
        HeadersFilter filter = configuredFilter();

        filter.doFilter(new MockHttpServletRequest(), new MockHttpServletResponse(), new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void continuesWhenEitherIdentityHeaderIsMissing() throws Exception {
        HeadersFilter filter = configuredFilter();
        MockHttpServletRequest missingRole = new MockHttpServletRequest();
        missingRole.addHeader("X-User-Id", "seller-1");
        filter.doFilter(missingRole, new MockHttpServletResponse(), new MockFilterChain());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();

        MockHttpServletRequest missingUser = new MockHttpServletRequest();
        missingUser.addHeader("X-User-Role", "SELLER");
        filter.doFilter(missingUser, new MockHttpServletResponse(), new MockFilterChain());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    private HeadersFilter configuredFilter() {
        HeadersFilter filter = new HeadersFilter();
        ReflectionTestUtils.setField(filter, "AUTH_USER_ID_HEADER", "X-User-Id");
        ReflectionTestUtils.setField(filter, "AUTH_USER_ROLE_HEADER", "X-User-Role");
        return filter;
    }
}
