package org.tems.service;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.UUID;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.tems.dao.AuditLogDao;
import org.tems.entity.Profile;
import org.tems.entity.User;
import org.tems.exception.ApiException;
import org.tems.repository.StaffRepository;
import org.tems.repository.StudentRepository;
import org.tems.repository.UserRepository;

/** Profile photos. Every signed-in member may see them. */
@Service
@Transactional
public class PhotoService {
    private static final int WIDTH = 360;
    private static final int HEIGHT = 450;
    private static final int LARGEST_SIDE = 6000;

    private final StudentRepository students;
    private final StaffRepository staff;
    private final UserRepository users;
    private final FileStore files;
    private final AuditLogDao audit;

    PhotoService(StudentRepository students, StaffRepository staff, UserRepository users, FileStore files, AuditLogDao audit) {
        this.students = students;
        this.staff = staff;
        this.users = users;
        this.files = files;
        this.audit = audit;
    }

    /** Sets or, with no picture, removes the signed-in person's own photo. */
    public void setOwn(UUID userId, byte[] picture) {
        User user = users.findById(userId).orElseThrow();
        Profile profile = user.getRole().manages() ? staff.findByUserId(userId).orElseThrow() : students.findByUserId(userId).orElseThrow();
        set(userId, profile, picture);
    }

    public void setForStudent(UUID by, UUID studentId, byte[] picture) {
        set(by, students.findById(studentId).orElseThrow(() -> ApiException.notFound("member")), picture);
    }

    private void set(UUID by, Profile profile, byte[] picture) {
        UUID earlier = profile.getPhotoId();
        profile.setPhotoId(picture == null ? null : files.save(by, "photo.jpg", "image/jpeg", shrink(picture)));
        if (earlier != null) {
            // The profile must stop pointing at the old file before the file can go.
            students.flush();
            files.delete(earlier);
        }
        audit.add(by, picture == null ? "photo removed" : "photo changed", profile.getName());
    }

    /**
     * Draws the picture again as a small JPEG. Whatever else the upload carried, such as where it was taken, is left behind,
     * and anything that is not a picture is refused.
     */
    private static byte[] shrink(byte[] upload) {
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(upload))) {
            var readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) throw unreadable();
            ImageReader reader = readers.next();
            try {
                reader.setInput(in);
                // Checked before decoding, so a tiny file cannot claim a huge picture and use up the memory.
                if (reader.getWidth(0) > LARGEST_SIDE || reader.getHeight(0) > LARGEST_SIDE) throw ApiException.invalid("This picture is too large.");
                BufferedImage image = reader.read(0);
                double scale = Math.min(1, Math.min((double) WIDTH / image.getWidth(), (double) HEIGHT / image.getHeight()));
                int w = Math.max(1, (int) Math.round(image.getWidth() * scale));
                int h = Math.max(1, (int) Math.round(image.getHeight() * scale));
                var small = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
                var draw = small.createGraphics();
                draw.drawImage(image.getScaledInstance(w, h, java.awt.Image.SCALE_SMOOTH), 0, 0, Color.WHITE, null);
                draw.dispose();
                var out = new ByteArrayOutputStream();
                ImageIO.write(small, "jpg", out);
                return out.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException e) {
            throw unreadable();
        }
    }

    private static ApiException unreadable() {
        return ApiException.invalid("That file could not be read as a photo. Try a JPG or PNG.");
    }
}
