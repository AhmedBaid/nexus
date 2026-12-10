package com.api.media_service.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.function.Consumer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.api.media_service.exception.MediaNotFoundException;

import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.core.ResponseInputStream;

@ExtendWith(MockitoExtension.class)
@SuppressWarnings("unchecked")
class S3StorageServiceTest {

    @Mock
    private S3Client s3;

    private S3StorageService storage;

    @BeforeEach
    void setUp() {
        storage = new S3StorageService(s3, "media-bucket");
    }

    @Test
    void ensureBucketDoesNothingWhenBucketExists() {
        storage.ensureBucket();

        verify(s3).headBucket(any(Consumer.class));
    }

    @Test
    void ensureBucketCreatesMissingBucket() {
        doThrow(NoSuchBucketException.builder().build())
                .when(s3).headBucket(any(Consumer.class));

        storage.ensureBucket();

        verify(s3).createBucket(any(Consumer.class));
    }

    @Test
    void saveStoresObjectAndContentType() {
        InputStream data = new ByteArrayInputStream(new byte[] { 1, 2, 3 });

        storage.save("image.jpg", data, 3, "image/jpeg");

        verify(s3).putObject(any(Consumer.class), any(RequestBody.class));
    }

    @Test
    void saveWrapsSdkFailures() {
        doThrow(SdkException.builder().message("S3 unavailable").build())
                .when(s3).putObject(any(Consumer.class), any(RequestBody.class));

        assertThatThrownBy(() -> storage.save("image.jpg", new ByteArrayInputStream(new byte[] { 1 }), 1, "image/jpeg"))
                .isInstanceOf(StorageException.class)
                .hasMessageContaining("Failed to store object image.jpg");
    }

    @Test
    void loadReturnsObjectStream() {
        ResponseInputStream<GetObjectResponse> stream = mock(ResponseInputStream.class);
        org.mockito.Mockito.when(s3.getObject(any(Consumer.class))).thenReturn(stream);

        assertThat(storage.load("image.jpg")).isSameAs(stream);
    }

    @Test
    void loadMapsMissingObjectToMediaNotFound() {
        doThrow(NoSuchKeyException.builder().build()).when(s3).getObject(any(Consumer.class));

        assertThatThrownBy(() -> storage.load("missing.jpg"))
                .isInstanceOf(MediaNotFoundException.class);
    }

    @Test
    void loadWrapsOtherSdkFailures() {
        doThrow(SdkException.builder().message("S3 unavailable").build())
                .when(s3).getObject(any(Consumer.class));

        assertThatThrownBy(() -> storage.load("image.jpg"))
                .isInstanceOf(StorageException.class)
                .hasMessageContaining("Failed to read object image.jpg");
    }

    @Test
    void deleteRemovesObject() {
        storage.delete("image.jpg");

        verify(s3).deleteObject(any(Consumer.class));
    }

    @Test
    void deleteWrapsClientFailures() {
        doThrow(new RuntimeException("delete failed"))
                .when(s3).deleteObject(any(Consumer.class));

        assertThatThrownBy(() -> storage.delete("image.jpg"))
                .isInstanceOf(StorageException.class)
                .hasMessageContaining("Failed to delete object image.jpg");
    }

    @Test
    void ensureBucketStopsRetryingWhenThreadIsInterrupted() {
        doThrow(SdkException.builder().message("not ready").build())
                .when(s3).headBucket(any(Consumer.class));
        Thread.currentThread().interrupt();

        try {
            assertThatThrownBy(storage::ensureBucket)
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("media-bucket");
            assertThat(Thread.currentThread().isInterrupted()).isTrue();
        } finally {
            Thread.interrupted();
        }
    }
}
