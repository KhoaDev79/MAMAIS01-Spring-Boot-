package com.mamais01.backend.order.repository;

import com.mamais01.backend.order.entity.MembershipTierEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Các hạng thành viên. Nội bộ module order. */
public interface MembershipTierRepository extends JpaRepository<MembershipTierEntity, String> {

    List<MembershipTierEntity> findAllByOrderByMinSpendAsc();
}
