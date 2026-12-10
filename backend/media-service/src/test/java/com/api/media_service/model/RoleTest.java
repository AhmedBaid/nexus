package com.api.media_service.model;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class RoleTest {

    @Test
    void exposesAuthorities() {
        assertThat(Role.CLIENT.toAuthority()).isEqualTo("ROLE_CLIENT");
        assertThat(Role.SELLER.toAuthority()).isEqualTo("ROLE_SELLER");
    }
}
