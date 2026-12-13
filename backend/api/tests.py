import io
import tempfile
from datetime import date

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from .models import GymSettings, MembershipPlan, User, UserRole


def _make_test_image(name: str = "avatar.jpg") -> SimpleUploadedFile:
    buf = io.BytesIO()
    img = Image.new("RGB", (100, 100), color=(249, 115, 22))
    img.save(buf, format="JPEG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/jpeg")


class MemberPhotoUploadTests(APITestCase):
    def setUp(self):
        GymSettings.get_settings()
        self.user = User.objects.create_user(
            username="owner_test",
            password="password123",
            role=UserRole.OWNER,
        )
        self.plan = MembershipPlan.objects.create(
            name="1 Month Weight Training",
            duration_days=30,
            price="1000.00",
        )
        self.client.force_authenticate(user=self.user)

    def test_onboard_member_with_photo_multipart(self):
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                photo = _make_test_image("member.jpg")
                res = self.client.post(
                    "/api/members/onboard/",
                    data={
                        "full_name": "Rahul Sharma",
                        "phone": "9876543210",
                        "gender": "MALE",
                        "address": "Sinnar",
                        "plan_id": self.plan.id,
                        "start_date": date.today().isoformat(),
                        "paid_amount": "1000",
                        "payment_method": "UPI",
                        "photo": photo,
                    },
                    format="multipart",
                )
                self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
                self.assertIsNotNone(res.data["member"]["photo"])
                self.assertIn("members/", res.data["member"]["photo"])

    def test_onboard_member_without_photo_json(self):
        res = self.client.post(
            "/api/members/onboard/",
            data={
                "full_name": "Amit Patil",
                "phone": "9876543211",
                "gender": "MALE",
                "address": "Sinnar",
                "plan_id": self.plan.id,
                "start_date": date.today().isoformat(),
                "paid_amount": "1000",
                "payment_method": "CASH",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        self.assertIsNone(res.data["member"]["photo"])

    def test_update_and_clear_member_photo(self):
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                create_res = self.client.post(
                    "/api/members/onboard/",
                    data={
                        "full_name": "Priya Deshmukh",
                        "phone": "9876543212",
                        "gender": "FEMALE",
                        "address": "Nashik",
                        "plan_id": self.plan.id,
                        "paid_amount": "1000",
                    },
                    format="json",
                )
                self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
                member_id = create_res.data["member"]["id"]

                # Upload new photo via PATCH multipart
                patch_res = self.client.patch(
                    f"/api/members/{member_id}/",
                    data={"photo": _make_test_image("updated.jpg")},
                    format="multipart",
                )
                self.assertEqual(patch_res.status_code, status.HTTP_200_OK, patch_res.data)
                self.assertIsNotNone(patch_res.data["photo"])

                # Clear photo via PATCH json
                clear_res = self.client.patch(
                    f"/api/members/{member_id}/",
                    data={"photo": None},
                    format="json",
                )
                self.assertEqual(clear_res.status_code, status.HTTP_200_OK, clear_res.data)
                self.assertIsNone(clear_res.data["photo"])
