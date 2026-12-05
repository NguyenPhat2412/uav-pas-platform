package com.uav.platform.service.impl;

import com.uav.platform.entity.*;
import com.uav.platform.entity.Equipment;
import com.uav.platform.enums.*;
import com.uav.platform.error.SystemException;

import java.time.LocalDateTime;

/** Internal service implementation rules; persistence entities contain data only. */
public final class MissionEquipmentReservationOperations {
    private MissionEquipmentReservationOperations() {}

    public static MissionEquipmentReservation create(
            Mission mission, Equipment equipment, int quantity, String reservedBy) {
        MissionEquipmentReservation value = new MissionEquipmentReservation();

        if (quantity <= 0)
            throw SystemException.badRequest("Quantity must be positive", "INVALID_ARGUMENT");
        value.setMission(mission);
        value.setEquipment(equipment);
        value.setQuantity(quantity);
        value.setReservedBy(reservedBy);

        return value;
    }

    public static void release(MissionEquipmentReservation value) {
        value.setReleased(true);
        value.setReleasedAt(LocalDateTime.now());
    }
}
