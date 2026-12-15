Pod::Spec.new do |s|
  s.name = 'MiracalleEvidence'
  s.version = '1.0.0'
  s.summary = 'Local photo suggestions and depth capture for Miracalle'
  s.author = 'Miracalle contributors'
  s.license = 'MIT'
  s.homepage = 'https://github.com/miracalle/miracalle'
  s.source = { git: 'https://github.com/miracalle/miracalle.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ARKit', 'CoreImage', 'AVFoundation'
  s.weak_frameworks = 'FoundationModels'
  s.source_files = '*.swift'
end
