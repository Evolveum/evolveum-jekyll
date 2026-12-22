require 'json'
require 'cgi'
require 'time'

module Evolveum
  module StructuredData
    LICENSE = "https://creativecommons.org/licenses/by-nc-nd/4.0/".freeze

    def self.text(value)
      return nil if value.nil?

      CGI.unescapeHTML(value.to_s.gsub(/<[^>]*>/, "")).strip
    end

    def self.date(value)
      return nil if value.nil?

      value = Time.parse(value.to_s) unless value.respond_to?(:iso8601)
      value.iso8601
    rescue ArgumentError
      nil
    end

    def self.software_version(page)
      slug = page["midpointBranchSlug"]
      return nil if slug == "master"
      return page["midpointBranchDisplayName"] if slug

      page["midpointVersion"] if page["url"].to_s.start_with?("/midpoint/release/")
    end

    def self.midpoint?(page)
      page["midpointBranchSlug"] || page["url"].to_s.start_with?("/midpoint/")
    end

    def self.article(page, site)
      base = site["url"].to_s
      data = {
        "@context" => "https://schema.org",
        "@type" => "TechArticle",
        "headline" => text(page["title"]) || text(site["title"]),
        "url" => base + page["url"].to_s,
        "inLanguage" => "en",
        "license" => LICENSE,
        "publisher" => { "@type" => "Organization", "name" => "Evolveum", "url" => "https://evolveum.com/" },
        "isPartOf" => { "@type" => "WebSite", "name" => text(site["title"]), "url" => base + "/" }
      }
      description = text(page["description"])
      data["description"] = description if description && !description.empty?
      modified = date(page["lastModificationDate"])
      data["dateModified"] = modified if modified
      if midpoint?(page)
        about = { "@type" => "SoftwareApplication", "name" => "midPoint" }
        version = software_version(page)
        about["softwareVersion"] = version.to_s if version
        data["about"] = about
      end
      data
    end

    def self.breadcrumbs(crumbs, site)
      base = site["url"].to_s
      items = [{ "name" => "Home", "url" => "/" }] + crumbs.reject { |c| c[:url].nil? || c[:url] == "/" }
      return nil if items.length < 2

      {
        "@context" => "https://schema.org",
        "@type" => "BreadcrumbList",
        "itemListElement" => items.each_with_index.map do |c, i|
          { "@type" => "ListItem", "position" => i + 1, "name" => text(c[:name] || c["name"]), "item" => base + (c[:url] || c["url"]) }
        end
      }
    end

    def self.script(data)
      json = JSON.generate(data).gsub("</", "<\\/")
      "<script type=\"application/ld+json\">#{json}</script>"
    end

    class Tag < Liquid::Tag
      def render(context)
        page = context["page"]
        site = context["site"]
        out = [StructuredData.script(StructuredData.article(page, site))]
        navtree = site["data"] && site["data"]["nav"]
        if navtree && page["url"]
          crumbs = navtree.breadcrumbs(page["url"]).map { |n| { name: n.label, url: n.url } } rescue []
          list = StructuredData.breadcrumbs(crumbs, site)
          out << StructuredData.script(list) if list
        end
        out.join("\n    ")
      end
    end
  end
end

Liquid::Template.register_tag("structured_data", Evolveum::StructuredData::Tag)
