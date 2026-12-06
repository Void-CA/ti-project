-- Una sola alerta activa por regla/ubicacion/variable. Las resueltas quedan
-- fuera del indice para conservar el historial completo.
CREATE UNIQUE INDEX "Alert_active_rule_location_variable_key"
ON "Alert" ("ruleCode", "locationId", "variable")
WHERE "status" <> 'RESOLVED';
