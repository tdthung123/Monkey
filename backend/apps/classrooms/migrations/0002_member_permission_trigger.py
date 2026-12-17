"""DB guard required by doc 08 (table 21): a classroom member must point to an approved
permission of the same teacher and child. The service checks this too; the trigger
keeps the rule even for writes that bypass the service."""

from django.db import migrations

FUNCTION = """
CREATE OR REPLACE FUNCTION classroom_member_permission_check() RETURNS trigger AS $$
DECLARE
    perm RECORD;
    class_teacher uuid;
BEGIN
    IF NEW.status <> 'active' THEN
        RETURN NEW;
    END IF;
    SELECT teacher_id, child_id, status INTO perm
      FROM teacher_child_permissions WHERE id = NEW.permission_id;
    SELECT teacher_id INTO class_teacher FROM classrooms WHERE id = NEW.classroom_id;
    IF perm.teacher_id IS DISTINCT FROM class_teacher
       OR perm.child_id IS DISTINCT FROM NEW.child_id
       OR perm.status <> 'approved' THEN
        RAISE EXCEPTION 'classroom_members: permission does not match classroom/child'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER classroom_member_permission_check
BEFORE INSERT OR UPDATE ON classroom_members
FOR EACH ROW EXECUTE FUNCTION classroom_member_permission_check();
"""

REVERSE = """
DROP TRIGGER IF EXISTS classroom_member_permission_check ON classroom_members;
DROP FUNCTION IF EXISTS classroom_member_permission_check();
"""


class Migration(migrations.Migration):
    dependencies = [("classrooms", "0001_initial")]
    operations = [migrations.RunSQL(FUNCTION, REVERSE)]
