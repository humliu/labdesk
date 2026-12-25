
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `action` varchar(60) NOT NULL,
  `actor_username` varchar(40) NOT NULL,
  `detail` varchar(800) NOT NULL,
  `entity_id` bigint DEFAULT NULL,
  `entity_type` varchar(40) NOT NULL,
  `occurred_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_occurred_at` (`occurred_at`),
  KEY `idx_audit_actor` (`actor_username`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `description` varchar(240) NOT NULL,
  `name` varchar(60) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKt8o6pivur7nn124jehx7cygw5` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `equipment` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `asset_code` varchar(40) NOT NULL,
  `brand_model` varchar(100) NOT NULL,
  `description` varchar(1000) NOT NULL,
  `location` varchar(120) NOT NULL,
  `max_duration_minutes` int NOT NULL,
  `name` varchar(100) NOT NULL,
  `operational_status` enum('AVAILABLE','MAINTENANCE','RETIRED') NOT NULL,
  `version` bigint NOT NULL,
  `category_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKrg2b6vkw6f2bv2o4adgwse1cv` (`asset_code`),
  KEY `FK3impmgfje57ctslpxs6qd0x7y` (`category_id`),
  CONSTRAINT `FK3impmgfje57ctslpxs6qd0x7y` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `reservations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `cancellation_reason` varchar(400) DEFAULT NULL,
  `checked_out_at` datetime(6) DEFAULT NULL,
  `decision_note` varchar(400) DEFAULT NULL,
  `end_time` datetime(6) NOT NULL,
  `purpose` varchar(300) NOT NULL,
  `return_note` varchar(400) DEFAULT NULL,
  `returned_at` datetime(6) DEFAULT NULL,
  `reviewed_at` datetime(6) DEFAULT NULL,
  `start_time` datetime(6) NOT NULL,
  `status` enum('APPROVED','CANCELLED','CHECKED_OUT','EXPIRED','PENDING','REJECTED','RETURNED') NOT NULL,
  `version` bigint NOT NULL,
  `applicant_id` bigint NOT NULL,
  `checked_out_by` bigint DEFAULT NULL,
  `equipment_id` bigint NOT NULL,
  `returned_by` bigint DEFAULT NULL,
  `reviewer_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reservation_equipment_window` (`equipment_id`,`start_time`,`end_time`),
  KEY `idx_reservation_status` (`status`),
  KEY `idx_reservation_applicant` (`applicant_id`),
  KEY `FKc52he9jntxunmbp1itamqm5x9` (`checked_out_by`),
  KEY `FKpjynraqpmgynnvk2m5f8m1uwc` (`returned_by`),
  KEY `FKe7q504boh425mtd5g9x8umd6b` (`reviewer_id`),
  CONSTRAINT `FKbyc4wo49vljs86jvmybpsqypf` FOREIGN KEY (`applicant_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKc52he9jntxunmbp1itamqm5x9` FOREIGN KEY (`checked_out_by`) REFERENCES `users` (`id`),
  CONSTRAINT `FKe7q504boh425mtd5g9x8umd6b` FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKj6wgsju332ao5fpi4xfdtxqjd` FOREIGN KEY (`equipment_id`) REFERENCES `equipment` (`id`),
  CONSTRAINT `FKpjynraqpmgynnvk2m5f8m1uwc` FOREIGN KEY (`returned_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_roles` (
  `user_id` bigint NOT NULL,
  `role` enum('EQUIPMENT_ADMIN','SYSTEM_ADMIN','USER') NOT NULL,
  PRIMARY KEY (`user_id`,`role`),
  CONSTRAINT `FKhfh9dx7w3ubf1co1vdev94g3f` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `department` varchar(80) DEFAULT NULL,
  `display_name` varchar(60) NOT NULL,
  `email` varchar(120) DEFAULT NULL,
  `enabled` bit(1) NOT NULL,
  `password_hash` varchar(100) NOT NULL,
  `username` varchar(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKr43af9ap4edm43mmtq01oddj6` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_orders` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `description` varchar(1200) NOT NULL,
  `priority` enum('HIGH','LOW','MEDIUM') NOT NULL,
  `resolution_note` varchar(1000) DEFAULT NULL,
  `resolved_at` datetime(6) DEFAULT NULL,
  `started_at` datetime(6) DEFAULT NULL,
  `status` enum('IN_PROGRESS','OPEN','RESOLVED') NOT NULL,
  `title` varchar(100) NOT NULL,
  `version` bigint NOT NULL,
  `assignee_id` bigint DEFAULT NULL,
  `equipment_id` bigint NOT NULL,
  `reporter_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_work_order_status` (`status`),
  KEY `idx_work_order_equipment` (`equipment_id`),
  KEY `FKqowj8qhennf8ag28cpu6fkb9u` (`assignee_id`),
  KEY `FK7wkl4wavo3hu7lriabnl9ww04` (`reporter_id`),
  CONSTRAINT `FK2djemdaudbkrhy16yjqcmhrys` FOREIGN KEY (`equipment_id`) REFERENCES `equipment` (`id`),
  CONSTRAINT `FK7wkl4wavo3hu7lriabnl9ww04` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKqowj8qhennf8ag28cpu6fkb9u` FOREIGN KEY (`assignee_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

