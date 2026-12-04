package com.uav.platform.service.impl;

import com.uav.platform.entity.*;
import com.uav.platform.entity.Station;
import com.uav.platform.enums.*;
import com.uav.platform.error.SystemException;

/** Internal service implementation rules; persistence entities contain data only. */
public final class EquipmentOperations {
    private EquipmentOperations() {}

    public static void update(Equipment value, String name, EquipmentType type, Station station) {
        value.setName(name);
        value.setType(type);
        value.setStation(station);
    }

    public static void stockIn(Equipment value, int amount) {
        requirePositive(amount);
        value.setQuantity(value.getQuantity() + amount);
        value.setAvailableQuantity(value.getAvailableQuantity() + amount);
    }

    public static void stockOut(Equipment value, int amount) {
        requirePositive(amount);
        if (value.getAvailableQuantity() < amount)
            throw SystemException.conflict("Insufficient available equipment", "INVALID_STATE");
        value.setQuantity(value.getQuantity() - amount);
        value.setAvailableQuantity(value.getAvailableQuantity() - amount);
    }

    public static void reserve(Equipment value, int amount) {
        requirePositive(amount);
        if (value.getAvailableQuantity() < amount)
            throw SystemException.conflict("Insufficient available equipment", "INVALID_STATE");
        value.setAvailableQuantity(value.getAvailableQuantity() - amount);
        value.setReservedQuantity(value.getReservedQuantity() + amount);
    }

    public static void release(Equipment value, int amount) {
        requirePositive(amount);
        if (value.getReservedQuantity() < amount)
            throw SystemException.conflict("Insufficient reserved equipment", "INVALID_STATE");
        value.setReservedQuantity(value.getReservedQuantity() - amount);
        value.setAvailableQuantity(value.getAvailableQuantity() + amount);
    }

    public static void transferOut(Equipment value, int amount) {
        stockOut(value, amount);
    }

    private static void requirePositive(int amount) {
        if (amount <= 0)
            throw SystemException.badRequest("Quantity must be positive", "INVALID_ARGUMENT");
    }
}
