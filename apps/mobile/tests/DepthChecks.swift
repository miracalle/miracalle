import Foundation

@main
struct DepthChecks {
  static func main() {
    func sample(_ depth: Double = 0.10, radius: Double = 20, slope: Double = 0,
                gravity: SIMD3<Double> = SIMD3(0, 0, 1),
                change: (Int, Int, Double) -> Double = { _, _, z in z }) -> PitEstimate? {
      let side = 100
      let samples = (0..<(side * side)).map { index in
        let x = index % side - side / 2
        let y = index / side - side / 2
        let distance = hypot(Double(x), Double(y))
        let z = 1 / (1 / 1.5 + slope * Double(x) / 150)
        return change(x, y, z + (distance <= radius ? depth : 0))
      }
      return DepthGrid(side: side, samples: samples, focalX: 150, focalY: 150,
                       centerX: 50, centerY: 50, down: gravity).measure()
    }

    let known = PitEstimate(widthCm: 45, depthCm: 10)
    precondition(sample() == known)
    precondition(sample(slope: 0.10)?.depthCm == 10)
    precondition(sample(slope: 0.10) { x, y, z in z + sin(Double(x * y)) * 0.003 }?.depthCm == 10)
    precondition(sample(0) == nil)
    precondition(sample(0, slope: 0.20) == nil)
    precondition(sample(-0.20) == nil)
    precondition(sample(0.02) == nil)
    precondition(sample(0.50) == nil)
    precondition(sample(radius: 3) == nil)
    precondition(sample(radius: 45) == nil)
    precondition(sample(gravity: SIMD3(1, 0, 0)) == nil)
    precondition(sample { x, _, z in x > 0 ? .nan : z } == nil)
    precondition(sample { x, y, z in x == 0 && y == 0 ? .nan : z } == nil)
    precondition(sample { x, y, z in x * y > 0 ? z + 0.2 : z } == nil)
    precondition(sample { _, _, _ in .infinity } == nil)
    precondition(PitEstimate.consistent(known, nil) == nil)
    precondition(PitEstimate.consistent(known, PitEstimate(widthCm: 60, depthCm: 10)) == nil)
    precondition(PitEstimate.consistent(known, known) == known)
    print("18 synthetic depth checks passed")
  }
}
