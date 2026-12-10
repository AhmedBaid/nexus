package com.buy_01.media_service.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.List;
import java.util.Optional;

import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import com.api.media_service.client.ProductClient;
import com.api.media_service.dto.MediaResponse;
import com.api.media_service.exception.InvalidMediaException;
import com.api.media_service.exception.MediaNotFoundException;
import com.api.media_service.model.Media;
import com.api.media_service.repository.MediaRepository;
import com.api.media_service.service.MediaService;
import com.api.media_service.storage.StorageException;
import com.api.media_service.storage.StorageService;

@ExtendWith(MockitoExtension.class)
class MediaServiceTest {

    @Mock
    private MediaRepository repo;

    @Mock
    private StorageService storage;

    @Mock
    private ProductClient productClient;

    @InjectMocks
    private MediaService mediaService;

    private byte[] validJpegBytes;

    @BeforeEach
    void setUp() {
        validJpegBytes = new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00, 0x01, 0x02 };
    }

    @Test
    void uploadAll_Success() {
        MockMultipartFile file = new MockMultipartFile(
                "files", "test.jpg", "image/jpeg", validJpegBytes);

        when(repo.save(any(Media.class))).thenAnswer(invocation -> {
            Media m = invocation.getArgument(0);
            m.setId("media-id-123");
            return m;
        });

        List<MediaResponse> responses = mediaService.uploadAll(List.of(file), "prod-1", "user-1");

        assertThat(responses).hasSize(1);
        assertThat(responses.get(0).id()).isEqualTo("media-id-123");
        verify(productClient).assertOwnedBy("prod-1", "user-1");
        verify(storage).save(anyString(), any(), anyLong(), eq("image/jpeg"));
        verify(repo).save(any(Media.class));
    }

    @Test
    void uploadAll_ThrowsException_WhenFilesAreEmpty() {
        assertThatThrownBy(() -> mediaService.uploadAll(List.of(), "prod-1", "user-1"))
                .isInstanceOf(InvalidMediaException.class)
                .hasMessageContaining("At least one file is required");
    }

    @Test
    void uploadAll_ThrowsException_WhenFilesAreNull() {
        assertThatThrownBy(() -> mediaService.uploadAll(null, null, "user-1"))
                .isInstanceOf(InvalidMediaException.class)
                .hasMessageContaining("At least one file is required");
    }

    @Test
    void uploadAll_ThrowsException_WhenTooManyFiles() {
        List<MultipartFile> files = List.of(
                new MockMultipartFile("files", "1.jpg", "image/jpeg", validJpegBytes),
                new MockMultipartFile("files", "2.jpg", "image/jpeg", validJpegBytes),
                new MockMultipartFile("files", "3.jpg", "image/jpeg", validJpegBytes),
                new MockMultipartFile("files", "4.jpg", "image/jpeg", validJpegBytes),
                new MockMultipartFile("files", "5.jpg", "image/jpeg", validJpegBytes),
                new MockMultipartFile("files", "6.jpg", "image/jpeg", validJpegBytes)
        );

        assertThatThrownBy(() -> mediaService.uploadAll(files, "prod-1", "user-1"))
                .isInstanceOf(InvalidMediaException.class)
                .hasMessageContaining("Too many files");
    }

    @Test
    void uploadAll_ThrowsException_WhenUnsupportedFileContent() {
        byte[] fakeBytes = new byte[] { 0x00, 0x01, 0x02, 0x03 };
        MockMultipartFile file = new MockMultipartFile(
                "files", "test.txt", "image/jpeg", fakeBytes);

        assertThatThrownBy(() -> mediaService.uploadAll(List.of(file), "prod-1", "user-1"))
                .isInstanceOf(InvalidMediaException.class)
                .hasMessageContaining("Unsupported image content");
    }

    @Test
    void uploadAll_RejectsMissingEmptyOversizedAndNonImageFiles() {
        MultipartFile oversized = mock(MultipartFile.class);
        when(oversized.isEmpty()).thenReturn(false);
        when(oversized.getSize()).thenReturn(2L * 1024 * 1024 + 1);

        MultipartFile missingType = mock(MultipartFile.class);
        when(missingType.isEmpty()).thenReturn(false);
        when(missingType.getSize()).thenReturn(1L);

        MockMultipartFile empty = new MockMultipartFile("files", new byte[0]);
        MockMultipartFile text = new MockMultipartFile("files", "note.txt", "text/plain", new byte[] { 1 });

        assertThatThrownBy(() -> mediaService.uploadAll(java.util.Collections.singletonList(null), null, "user-1"))
                .isInstanceOf(InvalidMediaException.class).hasMessage("File is required");
        assertThatThrownBy(() -> mediaService.uploadAll(List.of(empty), null, "user-1"))
                .isInstanceOf(InvalidMediaException.class).hasMessage("File is required");
        assertThatThrownBy(() -> mediaService.uploadAll(List.of(oversized), null, "user-1"))
                .isInstanceOf(InvalidMediaException.class).hasMessageContaining("File too large");
        assertThatThrownBy(() -> mediaService.uploadAll(List.of(missingType), null, "user-1"))
                .isInstanceOf(InvalidMediaException.class).hasMessage("Only image files are allowed");
        assertThatThrownBy(() -> mediaService.uploadAll(List.of(text), null, "user-1"))
                .isInstanceOf(InvalidMediaException.class).hasMessage("Only image files are allowed");
        verifyNoInteractions(productClient, storage);
    }

    @Test
    void uploadAll_MapsFileReadFailureDuringValidation() throws Exception {
        MultipartFile file = mock(MultipartFile.class);
        when(file.isEmpty()).thenReturn(false);
        when(file.getSize()).thenReturn(10L);
        when(file.getContentType()).thenReturn("image/jpeg");
        when(file.getInputStream()).thenThrow(new IOException("cannot read"));

        assertThatThrownBy(() -> mediaService.uploadAll(List.of(file), null, "user-1"))
                .isInstanceOf(StorageException.class)
                .hasMessage("Cannot read the uploaded file");
    }

    @Test
    void uploadAll_TreatsBlankProductAsUnattachedMedia() {
        MockMultipartFile file = jpeg("image.jpg");
        when(repo.save(any(Media.class))).thenAnswer(invocation -> {
            Media media = invocation.getArgument(0);
            media.setId("media-1");
            return media;
        });

        List<MediaResponse> result = mediaService.uploadAll(List.of(file), "   ", "user-1");

        ArgumentCaptor<Media> saved = ArgumentCaptor.forClass(Media.class);
        verify(repo).save(saved.capture());
        assertThat(saved.getValue().getProductId()).isNull();
        assertThat(saved.getValue().getOwnerId()).isEqualTo("user-1");
        verifyNoInteractions(productClient);
        assertThat(result.getFirst().productId()).isNull();
    }

    @Test
    void uploadAll_DeletesStoredObjectWhenMetadataSaveFails() {
        when(repo.save(any(Media.class))).thenThrow(new RuntimeException("mongo unavailable"));

        assertThatThrownBy(() -> mediaService.uploadAll(List.of(jpeg("image.jpg")), null, "user-1"))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("mongo unavailable");

        verify(storage).delete(anyString());
    }

    @Test
    void uploadAll_RollsBackEarlierFilesWhenALaterSaveFails() {
        AtomicInteger saves = new AtomicInteger();
        when(repo.save(any(Media.class))).thenAnswer(invocation -> {
            Media media = invocation.getArgument(0);
            if (saves.getAndIncrement() == 0) {
                media.setId("media-1");
                return media;
            }
            throw new RuntimeException("second save failed");
        });

        assertThatThrownBy(() -> mediaService.uploadAll(
                List.of(jpeg("one.jpg"), jpeg("two.jpg")), null, "user-1"))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("second save failed");

        verify(repo).delete(argThat(media -> "media-1".equals(media.getId())));
        verify(storage, times(2)).delete(anyString());
    }

    @Test
    void uploadAll_MapsFileReadFailureDuringStorage() throws Exception {
        MultipartFile file = mock(MultipartFile.class);
        when(file.isEmpty()).thenReturn(false);
        when(file.getSize()).thenReturn((long) validJpegBytes.length);
        when(file.getContentType()).thenReturn("image/jpeg");
        when(file.getInputStream())
                .thenReturn(new ByteArrayInputStream(validJpegBytes))
                .thenThrow(new IOException("second read failed"));

        assertThatThrownBy(() -> mediaService.uploadAll(List.of(file), null, "user-1"))
                .isInstanceOf(StorageException.class)
                .hasMessage("Cannot upload the file");
        verify(storage, never()).save(anyString(), any(InputStream.class), anyLong(), anyString());
    }

    @Test
    void delete_Success_WhenOwnerMatches() {
        Media media = new Media();
        media.setId("m-1");
        media.setImagePath("path/to/image.jpg");
        media.setOwnerId("user-1");

        when(repo.findById("m-1")).thenReturn(Optional.of(media));

        mediaService.delete("m-1", "user-1");

        verify(repo).delete(media);
        verify(storage).delete("path/to/image.jpg");
    }

    @Test
    void delete_ThrowsNotFound_WhenOwnerMismatch() {
        Media media = new Media();
        media.setId("m-1");
        media.setOwnerId("user-other");

        when(repo.findById("m-1")).thenReturn(Optional.of(media));

        assertThatThrownBy(() -> mediaService.delete("m-1", "user-1"))
                .isInstanceOf(MediaNotFoundException.class);

        verify(repo, never()).delete(any());
        verify(storage, never()).delete(any());
    }

    @Test
    void metadataContentAndMissingMediaAreHandled() {
        Media media = media("m-1", "product-1", "user-1");
        InputStream content = new ByteArrayInputStream(new byte[] { 1, 2 });
        when(repo.findById("m-1")).thenReturn(Optional.of(media));
        when(repo.findById("missing")).thenReturn(Optional.empty());
        when(storage.load("m-1.jpg")).thenReturn(content);

        assertThat(mediaService.metadata("m-1")).isSameAs(media);
        assertThat(mediaService.content(media)).isSameAs(content);
        assertThatThrownBy(() -> mediaService.metadata("missing"))
                .isInstanceOf(MediaNotFoundException.class);
    }

    @Test
    void deleteStillRemovesMetadataWhenStorageCleanupFails() {
        Media media = media("m-1", "product-1", "user-1");
        when(repo.findById("m-1")).thenReturn(Optional.of(media));
        doThrow(new StorageException("delete failed", new RuntimeException()))
                .when(storage).delete("m-1.jpg");

        assertThatCode(() -> mediaService.delete("m-1", "user-1")).doesNotThrowAnyException();
        verify(repo).delete(media);
    }

    @Test
    void urlsByProduct_PreservesRequestedProductsAndSortsRepositoryLookup() {
        Media first = media("m-1", "product-1", "user-1");
        Media second = media("m-2", "product-1", "user-1");
        when(repo.findByProductIdIn(any(), any(Sort.class))).thenReturn(List.of(first, second));

        Map<String, List<String>> result = mediaService.urlsByProduct(List.of("product-1", "product-2"));

        assertThat(result.keySet()).containsExactly("product-1", "product-2");
        assertThat(result.get("product-1"))
                .containsExactly("/media/images/m-1", "/media/images/m-2");
        assertThat(result.get("product-2")).isEmpty();
    }

    @Test
    void deleteByProduct_RemovesOnlyRepositoryMatches() {
        Media first = media("m-1", "product-1", "user-1");
        Media second = media("m-2", "product-1", "user-1");
        when(repo.findByProductIdAndOwnerId("product-1", "user-1")).thenReturn(List.of(first, second));

        mediaService.deleteByProduct("product-1", "user-1");

        verify(repo).delete(first);
        verify(repo).delete(second);
        verify(storage).delete("m-1.jpg");
        verify(storage).delete("m-2.jpg");
    }

    private MockMultipartFile jpeg(String name) {
        return new MockMultipartFile("files", name, "image/jpeg", validJpegBytes);
    }

    private static Media media(String id, String productId, String ownerId) {
        Media media = new Media();
        media.setId(id);
        media.setImagePath(id + ".jpg");
        media.setProductId(productId);
        media.setOwnerId(ownerId);
        return media;
    }
}
