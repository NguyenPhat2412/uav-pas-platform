package com.uav.platform.dto.record;

import java.util.Arrays;
import java.util.Objects;

/** A validated attachment: mimeType is detected from the bytes, not taken from the client. */
public record ChatImage(String kind, String mimeType, String name, byte[] data) {
    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof ChatImage other)) return false;
        return Objects.equals(kind, other.kind)
                && Objects.equals(mimeType, other.mimeType)
                && Objects.equals(name, other.name)
                && Arrays.equals(data, other.data);
    }

    @Override
    public int hashCode() {
        return 31 * Objects.hash(kind, mimeType, name) + Arrays.hashCode(data);
    }

    @Override
    public String toString() {
        return "ChatImage[kind="
                + kind
                + ", mimeType="
                + mimeType
                + ", name="
                + name
                + ", data="
                + Arrays.toString(data)
                + "]";
    }
}
