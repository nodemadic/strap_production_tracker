-- Create function to get next PCB serial number
CREATE OR REPLACE FUNCTION get_next_pcb_serial()
RETURNS CHAR(6) AS $$
DECLARE
    max_serial CHAR(6);
    next_number INTEGER;
BEGIN
    SELECT serial_number INTO max_serial
    FROM pcbs
    ORDER BY serial_number DESC
    LIMIT 1;

    IF max_serial IS NULL THEN
        RETURN '000001';
    END IF;

    next_number := CAST(max_serial AS INTEGER) + 1;
    RETURN LPAD(next_number::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;
