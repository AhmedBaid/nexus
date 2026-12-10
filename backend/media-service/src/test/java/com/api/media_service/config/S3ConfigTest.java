package com.api.media_service.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import software.amazon.awssdk.services.s3.S3Client;

class S3ConfigTest {

    @Test
    void buildsConfiguredS3Client() {
        S3Config config = new S3Config();

        try (S3Client client = config.s3Client(
                "http://localhost:9000", "access", "secret", "us-east-1")) {
            assertThat(client).isNotNull();
        }
    }
}
