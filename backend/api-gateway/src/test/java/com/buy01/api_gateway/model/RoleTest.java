package com.buy01.api_gateway.model;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;

import org.junit.jupiter.api.Test;

class RoleTest {

    @Test
    void exposesAllSupportedRoles() {
        assertArrayEquals(new Role[] { Role.CLIENT, Role.SELLER }, Role.values());
    }
}
