import java.io.*;
import java.math.BigInteger;
import java.util.*;
import java.util.function.*;
import java.util.stream.*;

/** Compiled once at image build time to record which javac classes belong in the shared archive. */
public class Main {
    record Edge(int to, long weight) {}

    sealed interface Shape permits Square, Circle {}
    record Square(double side) implements Shape {}
    record Circle(double radius) implements Shape {}

    static double area(Shape s) {
        return switch (s) {
            case Square q -> q.side() * q.side();
            case Circle c -> Math.PI * c.radius() * c.radius();
        };
    }

    static <T extends Comparable<T>> T best(List<T> items, BinaryOperator<T> pick) {
        T best = null;
        for (T item : items) best = best == null ? item : pick.apply(best, item);
        return best;
    }

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer("3 1 2");
        int[] a = new int[st.countTokens()];
        for (int i = 0; i < a.length; i++) a[i] = Integer.parseInt(st.nextToken());
        Map<Integer, List<Edge>> graph = new HashMap<>();
        for (int x : a) graph.computeIfAbsent(x, k -> new ArrayList<>()).add(new Edge(x + 1, 1L << x));
        PriorityQueue<Edge> queue = new PriorityQueue<>(Comparator.comparingLong(Edge::weight).reversed());
        graph.values().forEach(queue::addAll);
        StringBuilder sb = new StringBuilder();
        try {
            while (!queue.isEmpty()) sb.append(queue.poll()).append('\n');
        } finally {
            System.out.printf("%s %.3f %s%n", sb, area(new Circle(1)), BigInteger.TWO.pow(70));
        }
        String joined = Arrays.stream(a).boxed().map(String::valueOf).collect(Collectors.joining(","));
        new PrintWriter(System.out, true).println(joined + best(List.of(1, 2), (x, y) -> x > y ? x : y));
    }
}
