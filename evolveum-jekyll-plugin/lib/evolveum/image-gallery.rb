require 'asciidoctor'
require 'asciidoctor/extensions'

module Evolveum

  class ImageGalleryTreeprocessor < Asciidoctor::Extensions::Treeprocessor
    def process(document)
      document.find_by(context: :table).each do |table|
        images = gallery_images(table)
        next unless images

        gallery = Asciidoctor::Block.new(table.parent, :open, content_model: :compound)
        gallery.add_role('ev-gallery')
        gallery.id = table.id if table.id
        gallery.title = table.title if table.title?
        images.each { |image| gallery << image }

        siblings = table.parent.blocks
        siblings[siblings.index(table)] = gallery
      end
      nil
    end

    def gallery_images(table)
      return nil unless table.attr('frame') == 'none'

      images = []
      (table.rows.head + table.rows.body + table.rows.foot).flatten.each do |cell|
        if cell.style == :asciidoc
          blocks = cell.inner_document.blocks
          next if blocks.empty?
          return nil unless blocks.length == 1 && blocks[0].context == :image

          images << blocks[0]
        else
          return nil unless cell.text.to_s.strip.empty?
        end
      end
      images.empty? ? nil : images
    end
  end

end
