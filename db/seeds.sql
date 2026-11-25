INSERT INTO devices (device_id, name, model, device_type, location, interface) VALUES
('TEMP-01',   'Temperatura Digital Gabinete', 'DS18B20',      'environmental', 'Interior Rack Principal', '1-Wire'),
('THERM-01',  'Termistor Secundario',         'KY-028',       'environmental', 'Zona Fuente / CPU',       'ADC/Digital'),
('REED-01',   'Contacto Puerta Principal',    'KY-025',       'security',      'Puerta Frontal Gabinete', 'Digital'),
('REED-02',   'Contacto Tapa Secundaria',     'KY-021',       'security',      'Panel Lateral Gabinete',  'Digital'),
('FAN-01',    'Ventilador Extracción 1',      'DE07015B12L',  'actuator_fb',   'Techo Gabinete Izq',      'PWM/Tach'),
('FAN-02',    'Ventilador Extracción 2',      'DE07015B12L',  'actuator_fb',   'Techo Gabinete Der',      'PWM/Tach'),
('FAN-03',    'Ventilador Auxiliar',          'SDF8020LS',    'actuator_fb',   'Bahía Discos / Servidor', '3-Wire'),
('RTC-01',    'Reloj de Tiempo Real',         'DS1302',       'clock',         'Placa Control UNO R3',    '3-Wire'),
('UI-JOY-01', 'Joystick Navegación Local',    'KY-023',       'ui_control',    'Sentinel Pad Local',      'ADC/Digital'),
('UI-ENC-01', 'Encoder Selector Perfiles',    'KY-040',       'ui_control',    'Sentinel Pad Local',      'Digital'),
('NET-DEB-01','Sonda Red y Servicios Debian', 'Debian-Probe', 'network_probe', 'Servidor Debian',         'TLS/API')
ON CONFLICT (device_id) DO NOTHING;

INSERT INTO sensor_weights (device_id, metric, base_weight, warning_threshold, critical_threshold, is_veto_sensor) VALUES
('TEMP-01',   'temperature',       0.2500, 35.0, 42.0, true),
('THERM-01',  'analog_raw',        0.1000, 650,  800,  false),
('REED-01',   'contact_state',     0.1500, 1.0,  1.0,  false),
('REED-02',   'contact_state',     0.1000, 1.0,  1.0,  false),
('FAN-01',    'rpm',               0.0800, 800,  300,  false),
('FAN-02',    'rpm',               0.0800, 800,  300,  false),
('FAN-03',    'pulse_ok',          0.0400, 0.0,  0.0,  false),
('RTC-01',    'rtc_valid',         0.0500, 0.0,  0.0,  false),
('UI-JOY-01', 'button_state',      0.0000, NULL, NULL, false),
('UI-ENC-01', 'selected_profile',  0.0000, NULL, NULL, false),
('NET-DEB-01','anomaly_score',     0.1500, 0.60, 0.85, false);
