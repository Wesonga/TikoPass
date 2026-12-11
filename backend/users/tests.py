from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase


class RegistrationRoleTests(APITestCase):
    def register(self, username, role):
        return self.client.post(
            "/api/auth/register/",
            {
                "username": username,
                "password": "valid-test-password",
                "role": role,
            },
            format="json",
        )

    def test_public_registration_cannot_assign_privileged_roles(self):
        user_model = get_user_model()
        for role in (
            user_model.Role.ORGANIZER,
            user_model.Role.GATE_STAFF,
            user_model.Role.ADMIN,
        ):
            with self.subTest(role=role):
                response = self.register(f"user-{role.lower()}", role)

                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertFalse(
                    user_model.objects.filter(username=f"user-{role.lower()}").exists()
                )

    def test_public_registration_can_assign_attendee_role(self):
        response = self.register("attendee", get_user_model().Role.ATTENDEE)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["role"], get_user_model().Role.ATTENDEE)
