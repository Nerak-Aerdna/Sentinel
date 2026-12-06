INSERT INTO devices (device_id, name, model, device_type, location, interface) VALUES
('TEMP-01',    'Temperatura Digital Servidor', 'DS18B20',      'environmental', 'Interior Rack Principal', '1-Wire'),
('DHT11-01',   'Temperatura y Humedad Amb.',   'DHT11',        'environmental', 'Interior Gabinete',       'GPIO Digital'),
('MPU6050-01', 'Acelerómetro y Giroscopio',    'MPU6050',      'security',      'Chasis Servidor',         'I2C'),
('REED-01',    'Contacto Puerta Principal',    'Reed Switch',  'security',      'Puerta Frontal Gabinete', 'GPIO Digital'),
('REED-02',    'Contacto Tapa Secundaria',     'Reed Switch',  'security',      'Panel Lateral Gabinete',  'GPIO Digital'),
('FAN-01',     'Ventilador Extracción 1',      'Ventilador 3H','actuator_fb',   'Techo Gabinete Izq',      '3-Wire'),
('FAN-02',     'Ventilador Extracción 2',      'Ventilador 4H','actuator_fb',   'Techo Gabinete Der',      'PWM/4-Wire'),
('RTC-01',     'Reloj de Tiempo Real',         'DS1302',       'clock',         'Placa Control UNO Q',     '3-Wire'),
('UI-JOY-01',  'Joystick Navegación Local',    'KY-023',       'ui_control',    'Sentinel Pad Local',      'ADC/Digital'),
('UI-ENC-01',  'Encoder Selector Perfiles',    'KY-040',       'ui_control',    'Sentinel Pad Local',      'Digital'),
('NET-DEB-01', 'Sonda Red y Servicios Debian', 'Debian-Probe', 'network_probe', 'Servidor Debian 13',      'TLS/API')
ON CONFLICT (device_id) DO NOTHING;

INSERT INTO sensor_weights (device_id, metric, base_weight, warning_threshold, critical_threshold, is_veto_sensor) VALUES
('TEMP-01',    'temperature',      0.2500, 35.0, 42.0, true),
('DHT11-01',   'humidity',         0.0700, 70.0, 85.0, false),
('MPU6050-01', 'vibration',        0.0700, 1.50, 2.50, false),
('REED-01',    'contact_state',    0.1500, 1.0,  1.0,  false),
('REED-02',    'contact_state',    0.1000, 1.0,  1.0,  false),
('FAN-01',     'rpm',              0.0800, 800,  300,  false),
('FAN-02',     'rpm',              0.0800, 800,  300,  false),
('RTC-01',     'rtc_valid',        0.0500, 0.0,  0.0,  false),
('UI-JOY-01',  'button_state',     0.0000, NULL, NULL, false),
('UI-ENC-01',  'selected_profile', 0.0000, NULL, NULL, false),
('NET-DEB-01', 'anomaly_score',    0.1500, 0.60, 0.85, false);
