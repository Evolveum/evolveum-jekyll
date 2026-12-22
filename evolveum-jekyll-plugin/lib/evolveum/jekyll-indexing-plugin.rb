require 'set'

module Evolveum
  module Indexing
    REFERENCE_PREFIX = "/midpoint/reference/".freeze
    UNSUPPORTED_SLUGS = ["before-4.8"].freeze

    def self.apply(pages, default_slug, unsupported_slugs = UNSUPPORTED_SLUGS)
      urls = pages.map(&:url).to_set
      pages.each do |page|
        next unless page.url.start_with?(REFERENCE_PREFIX)

        slug, rest = page.url.delete_prefix(REFERENCE_PREFIX).split("/", 2)
        next unless unsupported_slugs.include?(slug)

        page.data["robots"] = "noindex"
        current = "#{REFERENCE_PREFIX}#{default_slug}/#{rest}"
        page.data["canonical_url"] = current if urls.include?(current)
      end
    end
  end
end

Jekyll::Hooks.register :site, :post_read do |site|
  next unless site.config.dig("environment", "name").to_s.include?("docs")

  default_slug = VersionReader.get_config_value("defaultBranch").to_s.delete_prefix("docs/")
  next if default_slug.empty?

  unsupported = Evolveum::Indexing::UNSUPPORTED_SLUGS + Array(VersionReader.get_config_value("deprecatedVersionsWhDocs"))
  Evolveum::Indexing.apply(site.pages, default_slug, unsupported)
end
