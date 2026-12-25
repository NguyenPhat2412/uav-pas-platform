package com.uav.platform.entity;

import com.uav.platform.common.entity.BaseEntity;
import com.uav.platform.enums.*;

import jakarta.persistence.*;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "uavs")
@Getter
@Setter
@NoArgsConstructor
public class Uav extends BaseEntity {
    @Column(nullable = false, length = 100)
    private String model;

    @Column(name = "serial_number", nullable = false, unique = true, length = 100)
    private String serialNumber;

    @Column(nullable = false, length = 120)
    private String manufacturer;

    @Column(name = "registration_number", length = 40)
    private String registrationNumber;

    @Column(name = "max_takeoff_weight_kg", precision = 7, scale = 3)
    private BigDecimal maxTakeoffWeightKg;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UavStatus status = UavStatus.AVAILABLE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "station_id")
    private Station station;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "provider_id")
    private ProviderProfile provider;

    @Column(name = "last_maintenance_at")
    private LocalDateTime lastMaintenanceAt;

    public Uav(String model, String serialNumber, String manufacturer) {
        this.model = model;
        this.serialNumber = serialNumber;
        this.manufacturer = manufacturer;
    }
}
