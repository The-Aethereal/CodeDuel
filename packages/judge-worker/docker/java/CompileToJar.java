import java.io.FileOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import javax.tools.ToolProvider;

/** Compiles one source file and packs the classes into a jar, in a single JVM start. */
public final class CompileToJar {
    public static void main(String[] args) throws Exception {
        Path classes = Files.createDirectories(Path.of("classes"));
        int status = ToolProvider.getSystemJavaCompiler().run(
                null, System.out, System.err,
                "-encoding", "UTF-8", "-nowarn", "-proc:none", "-Xmaxerrs", "20",
                "-d", classes.toString(), args[0]);
        if (status != 0) System.exit(1);

        try (var jar = new ZipOutputStream(new FileOutputStream(args[1]));
                var files = Files.walk(classes)) {
            // Stored, not deflated: the JVM starts faster and the jar only lives in memory.
            jar.setMethod(ZipOutputStream.STORED);
            for (Path file : (Iterable<Path>) files.filter(Files::isRegularFile)::iterator) {
                byte[] bytes = Files.readAllBytes(file);
                var crc = new CRC32();
                crc.update(bytes);
                var entry = new ZipEntry(classes.relativize(file).toString());
                entry.setSize(bytes.length);
                entry.setCrc(crc.getValue());
                jar.putNextEntry(entry);
                jar.write(bytes);
            }
        }
    }
}
