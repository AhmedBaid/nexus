package com.api.media_service.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ImageSnifferTest {

    @Test
    void detectsSupportedImageSignatures() {
        assertThat(ImageSniffer.detect(bytes(0xFF, 0xD8, 0xFF)))
                .isEqualTo(new ImageSniffer.Detected("image/jpeg", "jpg"));
        assertThat(ImageSniffer.detect(bytes(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)))
                .isEqualTo(new ImageSniffer.Detected("image/png", "png"));
        assertThat(ImageSniffer.detect(bytes('G', 'I', 'F', '8', '7', 'a')))
                .isEqualTo(new ImageSniffer.Detected("image/gif", "gif"));
        assertThat(ImageSniffer.detect(bytes('G', 'I', 'F', '8', '9', 'a')))
                .isEqualTo(new ImageSniffer.Detected("image/gif", "gif"));
        assertThat(ImageSniffer.detect(bytes('R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P')))
                .isEqualTo(new ImageSniffer.Detected("image/webp", "webp"));
    }

    @Test
    void rejectsTruncatedAndIncorrectSignatures() {
        assertThat(ImageSniffer.detect(new byte[0])).isNull();
        assertThat(ImageSniffer.detect(bytes(0xFF, 0xD8))).isNull();
        assertThat(ImageSniffer.detect(bytes('G', 'I', 'F', '8', '8', 'a'))).isNull();
        assertThat(ImageSniffer.detect(bytes('R', 'I', 'F', 'F', 0, 0, 0, 0, 'N', 'O', 'P', 'E'))).isNull();
    }

    private static byte[] bytes(int... values) {
        byte[] result = new byte[values.length];
        for (int i = 0; i < values.length; i++) {
            result[i] = (byte) values[i];
        }
        return result;
    }
}
