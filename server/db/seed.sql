-- MANIT Bus Tracker — Sample Seed Data (safe to run multiple times)
-- Run server/db/schema.sql first, then run this script in MySQL Workbench.

USE manit_bus;

-- 1. Sample stops
INSERT INTO stops (id, name, lat, lng, is_active) VALUES
  (1, 'MANIT Main Gate', 23.212800, 77.409300, TRUE),
  (2, 'Academic Block (sample)', 23.215000, 77.406800, TRUE),
  (3, 'Central Library (sample)', 23.217200, 77.405800, TRUE),
  (4, 'Hostel Area (sample)', 23.218600, 77.409800, TRUE),
  (5, 'City Stop A (sample)', 23.210800, 77.416500, TRUE),
  (6, 'City Stop B (sample)', 23.215000, 77.419500, TRUE),
  (7, 'City Stop C (sample)', 23.220500, 77.415000, TRUE)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  lat = VALUES(lat),
  lng = VALUES(lng),
  is_active = VALUES(is_active);

-- 2. Sample routes
INSERT INTO routes (id, code, name, color, is_active) VALUES
  (1, 'R1', 'Campus Loop (sample)', '#2563EB', TRUE),
  (2, 'R2', 'City Line (sample)', '#EA580C', TRUE)
ON DUPLICATE KEY UPDATE
  code = VALUES(code),
  name = VALUES(name),
  color = VALUES(color),
  is_active = VALUES(is_active);

-- 3. Ordered stops per route
INSERT INTO route_stops (route_id, stop_id, stop_order) VALUES
  (1, 1, 1),
  (1, 2, 2),
  (1, 3, 3),
  (1, 4, 4),
  (2, 1, 1),
  (2, 5, 2),
  (2, 6, 3),
  (2, 7, 4)
ON DUPLICATE KEY UPDATE
  stop_id = VALUES(stop_id);

-- 4. Sample buses
INSERT INTO buses (id, bus_number, registration_no, capacity, is_active) VALUES
  (1, 'MANIT-01', 'MP04 XX 0001', 45, TRUE),
  (2, 'MANIT-02', 'MP04 XX 0002', 45, TRUE),
  (3, 'MANIT-03', 'MP04 XX 0003', 40, TRUE)
ON DUPLICATE KEY UPDATE
  bus_number = VALUES(bus_number),
  registration_no = VALUES(registration_no),
  capacity = VALUES(capacity),
  is_active = VALUES(is_active);

-- 5. Sample timings (IST)
INSERT INTO timings (id, route_id, departure_time, from_stop_id, days, note) VALUES
  (1, 1, '07:45:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (2, 1, '08:30:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (3, 1, '09:30:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (4, 1, '11:00:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (5, 1, '13:30:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (6, 1, '16:15:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (7, 1, '17:30:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (8, 1, '19:00:00', 1, 'mon,tue,wed,thu,fri,sat,sun', 'Last campus loop'),
  (9, 2, '08:00:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (10, 2, '10:00:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (11, 2, '12:30:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (12, 2, '15:00:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (13, 2, '17:15:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (14, 2, '18:45:00', 1, 'mon,tue,wed,thu,fri,sat,sun', NULL),
  (15, 2, '20:30:00', 1, 'mon,tue,wed,thu,fri,sat,sun', 'Last city bus')
ON DUPLICATE KEY UPDATE
  route_id = VALUES(route_id),
  departure_time = VALUES(departure_time),
  from_stop_id = VALUES(from_stop_id),
  days = VALUES(days),
  note = VALUES(note);
