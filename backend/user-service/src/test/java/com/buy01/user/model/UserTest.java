package com.buy01.user.model;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class UserTest {

    @Test
    void mapsPopulatedRoleToSpringAuthority() {
        User user = User.builder()
                .id("user-1")
                .email("seller@example.com")
                .password("encoded")
                .role(Role.SELLER)
                .build();

        assertThat(user.getAuthorities()).extracting(Object::toString)
                .containsExactly("ROLE_SELLER");
        assertThat(user.getUsername()).isEqualTo("seller@example.com");
        assertThat(user.getPassword()).isEqualTo("encoded");
        assertThat(user.isAccountNonExpired()).isTrue();
        assertThat(user.isAccountNonLocked()).isTrue();
        assertThat(user.isCredentialsNonExpired()).isTrue();
        assertThat(user.isEnabled()).isTrue();
    }

    @Test
    void returnsNoAuthoritiesForNullRole() {
        User user = new User();

        assertThat(user.getAuthorities()).isEmpty();
    }
}
