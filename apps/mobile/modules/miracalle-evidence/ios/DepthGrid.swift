import Foundation

struct PitEstimate: Equatable {
  let widthCm: Int
  let depthCm: Int

  static func consistent(_ first: Self?, _ second: Self?) -> Self? {
    guard let first, let second,
          abs(first.widthCm - second.widthCm) <= 5,
          abs(first.depthCm - second.depthCm) <= 5 else { return nil }
    return first
  }
}

struct DepthGrid {
  let side: Int
  let samples: [Double]
  let focalX: Double
  let focalY: Double
  let centerX: Double
  let centerY: Double
  let down: SIMD3<Double>

  func measure() -> PitEstimate? {
    guard (32...512).contains(side), samples.count == side * side,
          focalX > 0, focalY > 0, focalX.isFinite, focalY.isFinite,
          abs(dot(down, down) - 1) < 0.01 else { return nil }

    let middle = side / 2
    let rim = Int(Double(middle) * 0.78)
    var good = 0
    var borders = 0
    var support: [SIMD3<Double>] = []
    var quadrants = [0, 0, 0, 0]
    for index in samples.indices {
      let x = index % side
      let y = index / side
      let atBorder = max(abs(x - middle), abs(y - middle)) >= rim
      if atBorder { borders += 1 }
      let z = samples[index]
      guard (0.55...3.0).contains(z) else { continue }
      good += 1
      guard atBorder else { continue }
      support.append(SIMD3((Double(x) - centerX) / focalX, (Double(y) - centerY) / focalY, 1 / z))
      quadrants[(x < middle ? 0 : 1) + (y < middle ? 0 : 2)] += 1
    }
    guard good * 4 >= samples.count * 3, quadrants.allSatisfy({ $0 * 8 >= borders }),
          let plane = planeFromRim(support) else { return nil }

    // In pinhole coordinates, a flat road satisfies a*u + b*v + c = 1/z.
    let norm = sqrt(dot(plane, plane))
    guard norm.isFinite, norm > 0, dot(plane / norm, down) > 0.90, plane.z / norm > 0.7 else { return nil }
    let errors = support.map { abs(((plane.x * $0.x + plane.y * $0.y + plane.z) / $0.z - 1) / norm) }.sorted()
    guard errors[errors.count / 2] <= 0.012, errors[errors.count * 9 / 10] <= 0.024 else { return nil }
    let threshold = max(0.025, 3 * errors[errors.count / 2])
    var queue = [middle * side + middle]
    var visited = Set(queue)
    var points: [SIMD3<Double>] = []
    var depths: [Double] = []
    var head = 0
    while head < queue.count {
      let index = queue[head]
      head += 1
      let z = samples[index]
      guard (0.55...3.0).contains(z) else { continue }
      let x = index % side
      let y = index / side
      let point = SIMD3((Double(x) - centerX) * z / focalX, (Double(y) - centerY) * z / focalY, z)
      let depression = (dot(plane, point) - 1) / norm
      guard depression > threshold else { continue }
      guard depression < 0.35, max(abs(x - middle), abs(y - middle)) < rim - 1 else { return nil }
      points.append(point - (plane / norm) * depression)
      depths.append(depression)
      for next in [index - 1, index + 1, index - side, index + side] where visited.insert(next).inserted {
        queue.append(next)
      }
    }
    guard points.count >= 40 else { return nil }
    let depth = depths.sorted()[depths.count * 9 / 10]
    guard depth >= 0.045 else { return nil }
    let p = points[0]
    guard let edge = farthest(from: p, in: points), let end = farthest(from: edge, in: points) else { return nil }
    let width = sqrt(dot(end - edge, end - edge))
    let area = Double(points.count) * p.z * p.z / (focalX * focalY)
    guard (0.15...1.5).contains(width), area > width * width * 0.2 else { return nil }
    return PitEstimate(widthCm: Int((width * 20).rounded()) * 5, depthCm: Int((depth * 20).rounded()) * 5)
  }

  private func dot(_ a: SIMD3<Double>, _ b: SIMD3<Double>) -> Double {
    a.x * b.x + a.y * b.y + a.z * b.z
  }

  private func farthest(from p: SIMD3<Double>, in points: [SIMD3<Double>]) -> SIMD3<Double>? {
    points.max { dot($0 - p, $0 - p) < dot($1 - p, $1 - p) }
  }

  private func planeFromRim(_ points: [SIMD3<Double>]) -> SIMD3<Double>? {
    let mean = points.reduce(.zero, +) / Double(points.count)
    var xx = 0.0, xy = 0.0, yy = 0.0, xz = 0.0, yz = 0.0
    for point in points {
      let delta = point - mean
      xx += delta.x * delta.x
      xy += delta.x * delta.y
      yy += delta.y * delta.y
      xz += delta.x * delta.z
      yz += delta.y * delta.z
    }
    let determinant = xx * yy - xy * xy
    guard determinant > 1e-10 else { return nil }
    let a = (xz * yy - yz * xy) / determinant
    let b = (yz * xx - xz * xy) / determinant
    return SIMD3(a, b, mean.z - a * mean.x - b * mean.y)
  }
}
